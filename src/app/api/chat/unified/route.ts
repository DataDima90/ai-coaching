import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { buildUnifiedSystemPrompt } from '@/lib/agents/conversational-coordinator';
import { AGENT_REGISTRY } from '@/lib/agents/agent-registry';
import type { AgentId } from '@/types/agent';
import { saveMessage } from '@/lib/db/messages';
import { runAusgangslageExtraction } from '@/lib/stages/extract-ausgangslage';
import { runFindingsVerification } from '@/lib/stages/verify-findings';
import { saveFindings, loadFindingContext, loadFindings, loadDimensionSummaries, loadFindingCounts, updateFinding, addFindingNote, deleteFinding, createManualFinding } from '@/lib/db/ausgangslage';
import { runResearch } from '@/lib/stages/research';
import { saveResearch, loadResearch, markResearchRunning, markResearchFailed, hasResearch } from '@/lib/db/research';
import { CLAUDE_MODEL } from '@/lib/claude';
import { supabase } from '@/lib/db/supabase';
import { createClient as createDbClient, updateClient as updateDbClient, archiveClient as archiveDbClient, getClient as getDbClient, addContact as addDbContact, updateContact as updateDbContact, deleteContact as deleteDbContact, listContacts as listDbContacts } from '@/lib/db/clients';
import { saveSource, updateSourceMetadata, loadSources, deleteSource, getSource } from '@/lib/db/sources';
import { consumeTempContent } from '@/lib/db/temp-content';
import { loadAgentSettings } from '@/lib/db/agent-settings';
import { loadStrategicOverview, saveStrategicOverview, hasFindingsNewerThanOverview } from '@/lib/db/gesamtbild';
import { runStrategicOverview } from '@/lib/stages/strategic-overview';
import { loadStrategyResult, saveStrategyV3Result, hasOverviewNewerThanStrategy, reconstructV3FromDb, isV3StrategyData } from '@/lib/db/strategy';
import { runStrategy } from '@/lib/stages/strategy';
import { parseTranscriptMetadata } from '@/lib/utils/transcript-metadata';
import {
  listAllClients,
  resolveClient,
} from '@/lib/tools/query-tools';
import { logAgentAction } from '@/lib/db/activity';

export const dynamic = 'force-dynamic';
export const maxDuration = 600; // 10 min timeout for chat (full pipeline can take 2-5 min)

const anthropic = createAnthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

// Extract text content from a message (handles both plain content and UIMessage parts)
function extractContent(message: Record<string, unknown>): string {
  if (typeof message.content === 'string') return message.content;
  if (Array.isArray(message.parts)) {
    return (message.parts as Array<{ type: string; text?: string }>)
      .filter((p) => p.type === 'text' && p.text)
      .map((p) => p.text)
      .join('\n');
  }
  return '';
}

// Get client name from clientId
async function getClientName(clientId: string): Promise<string | null> {
  const { data } = await supabase
    .from('clients')
    .select('name')
    .eq('id', clientId)
    .single();
  return data?.name ?? null;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { messages, clientId, sessionId, selectedAgentId } = body;

    // clientId is now OPTIONAL - works from dashboard or client page
    const hasClientContext = clientId && typeof clientId === 'string';
    const hasSessionContext = sessionId && typeof sessionId === 'string';

    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: 'messages array is required' }, { status: 400 });
    }

    // Get client name for context if clientId is provided
    let clientName: string | null = null;
    if (hasClientContext) {
      clientName = await getClientName(clientId);
    }

    // Save the latest user message to Supabase (non-blocking — don't fail the request)
    // Now supports session-based persistence
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role === 'user' && (hasClientContext || hasSessionContext)) {
      const content = extractContent(lastMessage);
      if (content) {
        saveMessage({
          client_id: hasClientContext ? clientId : undefined,
          session_id: hasSessionContext ? sessionId : undefined,
          role: 'user',
          content,
        }).catch((err) => console.error('Failed to save user message:', err));
      }
    }

    // Load agent autonomy settings for HITL injection
    let agentSettings: Record<string, boolean> | undefined;
    try {
      agentSettings = await loadAgentSettings();
    } catch (err) {
      console.error('Failed to load agent settings, falling back to cautious mode:', err);
    }

    // Determine active agent: coordinator (ORION) or a specialist
    const isSpecialistChat = selectedAgentId && selectedAgentId !== 'coordinator';
    const activeAgentId: AgentId = isSpecialistChat ? selectedAgentId : 'coordinator';

    // Build system prompt: specialist's conversational prompt OR ORION's unified prompt
    let systemPrompt: string;
    if (isSpecialistChat) {
      const agent = AGENT_REGISTRY.get(activeAgentId);
      const specialistPrompt = agent?.prompts.conversational;
      if (!specialistPrompt) {
        return Response.json({ error: `Agent "${selectedAgentId}" has no conversational prompt` }, { status: 400 });
      }
      // Inject client context into specialist prompt
      const contextSuffix = hasClientContext
        ? `\n\n**Aktueller Kontext:** Client "${clientName}" (ID: ${clientId}).`
        : '';
      systemPrompt = specialistPrompt + contextSuffix;
    } else {
      systemPrompt = buildUnifiedSystemPrompt({
        clientId: hasClientContext ? clientId : undefined,
        clientName: clientName ?? undefined,
        pageName: hasClientContext ? 'Client Page' : 'Dashboard',
      }, agentSettings);
    }

    // Convert UIMessage[] (from TextStreamChatTransport) to ModelMessage[] (for streamText)
    const modelMessages = await convertToModelMessages(messages);

    // ── Tool access per agent ──
    // Specialists get a focused subset of tools relevant to their expertise.
    // ORION (coordinator) gets all tools.
    const SPECIALIST_TOOLS: Record<string, string[]> = {
      researcher: ['query_client_status', 'query_research', 'run_client_research', 'query_sources', 'query_contacts', 'list_clients', 'control_panel'],
      analyst: ['query_client_status', 'query_findings', 'query_sources', 'read_source', 'query_contacts', 'extract_insights', 'edit_finding', 'add_finding', 'list_clients', 'control_panel'],
      verifier: ['query_client_status', 'query_findings', 'query_sources', 'query_contacts', 'list_clients', 'control_panel'],
      synthesizer: ['query_client_status', 'query_findings', 'query_research', 'query_strategic_overview', 'list_clients', 'control_panel'],
      strategist: ['query_client_status', 'query_findings', 'query_research', 'query_strategic_overview', 'query_strategy', 'run_strategy', 'list_clients', 'control_panel'],
    };

    // Build the full tool set (always defined), then filter for specialists
    const allTools = {
        // =================================================================
        // Unified Query Tools (work with any client from any page)
        // =================================================================

        query_client_status: {
          description: 'Ruft den Projektstatus eines Clients ab: Client-Info, Ausgangslage-Coverage (8 Dimensionen mit Findings-Anzahl), Reifegrad-Levels, Research-Status und Quellen-Anzahl. DAS ist die zentrale Status-Abfrage.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum der Status abgefragt wird'),
            clientName: z.string().optional().describe('Name des Clients (optional - wenn nicht angegeben, wird der aktuelle Kontext-Client verwendet)'),
            navigate: z.boolean().optional().describe('Automatisch zur Client-Seite navigieren (default: true bei Cross-Client Query)'),
          }),
          execute: async ({ clientName: queryClientName, navigate }: { reason: string; clientName?: string; navigate?: boolean }) => {
            // Resolve target client
            let targetClientId = hasClientContext ? clientId : undefined;
            let resolvedClientName = queryClientName;
            if (queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden', suggestions: resolved.suggestions?.map(c => c.name) };
              }
              targetClientId = resolved.client.id;
              resolvedClientName = resolved.client.name;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              // Load client info
              const { data: client } = await supabase
                .from('clients')
                .select('id, name, industry, current_milestone, is_active, created_at')
                .eq('id', targetClientId)
                .single();

              if (!client) return { success: false, error: 'Client nicht gefunden.' };

              // Load Ausgangslage coverage
              const counts = await loadFindingCounts(targetClientId);
              const allDimensions = ['strategie', 'prozesse', 'daten', 'technologie', 'organisation', 'schmerzpunkte', 'erwartungen', 'rahmenbedingungen'];
              const covered = allDimensions.filter((d) => (counts[d as keyof typeof counts] ?? 0) > 0);
              const missing = allDimensions.filter((d) => (counts[d as keyof typeof counts] ?? 0) === 0);
              const totalFindings = Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0);

              // Load dimension summaries (Reifegrad levels)
              const summaries = await loadDimensionSummaries(targetClientId);

              // Check research status
              const hasResearchData = await hasResearch(targetClientId);

              // Load sources with details
              const sources = await loadSources(targetClientId);

              // Check strategic overview status
              const overview = await loadStrategicOverview(targetClientId);
              const overviewOutdated = overview ? await hasFindingsNewerThanOverview(targetClientId) : false;

              const result = {
                success: true,
                client: {
                  id: client.id,
                  name: client.name,
                  industry: client.industry,
                  milestone: client.current_milestone,
                  isActive: client.is_active,
                  createdAt: client.created_at,
                },
                ausgangslage: {
                  totalFindings,
                  countsByDimension: counts,
                  coveredDimensions: covered,
                  missingDimensions: missing,
                  dimensionSummaries: summaries.map(s => ({
                    dimension: s.dimension,
                    reifegrad: s.reifegrad,
                    keyInsight: s.key_insight,
                    findingCount: s.finding_count,
                  })),
                },
                strategicOverview: overview ? {
                  exists: true,
                  version: overview.version,
                  confidence: overview.confidence,
                  coreChallenge: overview.core_challenges?.[0]?.statement ?? 'Kein Gesamtbild',
                  handlungsfelderCount: overview.opportunity_clusters.length,
                  isOutdated: overviewOutdated,
                } : {
                  exists: false,
                  canRun: totalFindings >= 5,
                  findingsAvailable: totalFindings,
                },
                hasResearch: hasResearchData,
                sourceCount: sources.length,
                sources: sources.map(s => ({
                  id: s.id,
                  name: s.name,
                  type: s.type,
                  analysisStatus: (s.metadata as Record<string, unknown>)?.status ?? 'not_analyzed',
                })),
              };

              // Add navigation if querying a different client
              const shouldNavigate = navigate !== false && queryClientName;
              if (shouldNavigate) {
                return { ...result, panelControl: { type: 'switch_client', clientId: targetClientId } };
              }
              return result;
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Status-Abfrage fehlgeschlagen' };
            }
          },
        },

        // ── Ausgangslage Query Tools ──

        query_findings: {
          description: 'Ruft Findings (Erkenntnisse) der Ausgangslage ab. Kann nach Dimension gefiltert werden. Jedes Finding hat Citations (Zitate mit Quellenangabe). Navigiert zum Ausgangslage-Tab.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Name des Clients (optional)'),
            dimension: z.enum([
              'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
              'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
            ]).optional().describe('Filter nach Dimension'),
            navigate: z.boolean().optional().describe('Automatisch zur Client-Seite navigieren'),
          }),
          execute: async ({ clientName: queryClientName, dimension, navigate }: { clientName?: string; dimension?: string; navigate?: boolean }) => {
            let targetClientId = clientId;
            if (queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              const findings = await loadFindings(
                targetClientId,
                dimension as import('@/types/ausgangslage').AusganglageDimensionKey | undefined
              );
              const counts = await loadFindingCounts(targetClientId);
              const summaries = await loadDimensionSummaries(targetClientId);

              const result = {
                success: true,
                totalFindings: findings.length,
                countsByDimension: counts,
                findings: findings.map((f) => ({
                  dimension: f.dimension,
                  title: f.title,
                  description: f.description,
                  severity: f.severity,
                  status: f.status,
                  confidence: f.confidence,
                  citationCount: f.citations.length,
                  citations: f.citations.map((c) => ({
                    quote: c.quote,
                    speaker: c.speaker,
                    source: c.source_name,
                    position: c.position_label,
                  })),
                })),
                summaries: summaries.map((s) => ({
                  dimension: s.dimension,
                  summary: s.summary_text,
                  keyInsight: s.key_insight,
                  reifegrad: s.reifegrad,
                  findingCount: s.finding_count,
                })),
              };

              const shouldNavigate = navigate !== false;
              if (shouldNavigate && queryClientName) {
                const resolved = await resolveClient(queryClientName);
                if (resolved.success && resolved.client) {
                  return { ...result, panelControl: { type: 'switch_client', clientId: resolved.client.id, tab: 'erkenntnisse' } };
                }
              }
              if (shouldNavigate && hasClientContext) {
                return { ...result, panelControl: { type: 'navigate_tab', tab: 'erkenntnisse' } };
              }
              return result;
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Query failed' };
            }
          },
        },

        // ── Ausgangslage Mutation Tools (Finding CRUD) ──

        edit_finding: {
          description: 'Bearbeitet ein bestehendes Finding in der Ausgangslage. Findet das Finding per Titel (fuzzy match). Nicht-destruktiv — darf autonom ausgeführt werden.',
          inputSchema: z.object({
            findingTitle: z.string().describe('Titel des Findings (fuzzy match, case-insensitive)'),
            dimension: z.enum([
              'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
              'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
            ]).optional().describe('Dimension zur Disambiguierung (optional)'),
            clientName: z.string().optional().describe('Client-Name (optional)'),
            updates: z.object({
              title: z.string().optional().describe('Neuer Titel'),
              description: z.string().optional().describe('Neue Beschreibung'),
              severity: z.enum(['critical', 'high', 'medium', 'low']).nullable().optional().describe('Neue Severity'),
              tags: z.array(z.string()).optional().describe('Neue Tags'),
              confidence: z.enum(['high', 'medium', 'low']).optional().describe('Neue Confidence'),
              affected_departments: z.array(z.string()).optional().describe('Neue betroffene Abteilungen'),
              affected_processes: z.array(z.string()).optional().describe('Neue betroffene Prozesse'),
              stakeholder_level: z.enum(['operativ', 'management', 'c-level', 'querschnitt']).nullable().optional().describe('Neues Stakeholder-Level'),
              note: z.string().optional().describe('Notiz hinzufügen (wird mit Autor-Attribution gespeichert)'),
            }).describe('Felder die aktualisiert werden sollen'),
          }),
          execute: async ({ findingTitle, dimension, clientName: targetClientName, updates }: {
            findingTitle: string;
            dimension?: string;
            clientName?: string;
            updates: {
              title?: string;
              description?: string;
              severity?: 'critical' | 'high' | 'medium' | 'low' | null;
              tags?: string[];
              confidence?: 'high' | 'medium' | 'low';
              affected_departments?: string[];
              affected_processes?: string[];
              stakeholder_level?: 'operativ' | 'management' | 'c-level' | 'querschnitt' | null;
              note?: string;
            };
          }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              // Load findings and fuzzy-match by title
              const findings = await loadFindings(
                targetClientId,
                dimension as import('@/types/ausgangslage').AusganglageDimensionKey | undefined
              );

              const normalizedSearch = findingTitle.toLowerCase();
              const matches = findings.filter(f =>
                f.title.toLowerCase().includes(normalizedSearch) ||
                normalizedSearch.includes(f.title.toLowerCase())
              );

              if (matches.length === 0) {
                return {
                  success: false,
                  error: `Finding "${findingTitle}" nicht gefunden.`,
                  availableFindings: findings.slice(0, 10).map(f => ({ title: f.title, dimension: f.dimension })),
                };
              }

              if (matches.length > 1) {
                return {
                  success: false,
                  error: `Mehrere Findings passen zu "${findingTitle}". Bitte präzisiere:`,
                  ambiguousMatches: matches.map(f => ({ title: f.title, dimension: f.dimension, description: f.description.slice(0, 100) })),
                };
              }

              const target = matches[0];

              // Separate the note from other field updates
              const { note, ...fieldUpdates } = updates;
              await updateFinding(target.id, fieldUpdates);

              // If a note was provided, append it with ORION as author
              if (note) {
                await addFindingNote(target.id, 'ORION', note);
              }

              // Build change summary
              const changes: string[] = [];
              if (fieldUpdates.title) changes.push(`Titel: "${fieldUpdates.title}"`);
              if (fieldUpdates.description) changes.push(`Beschreibung aktualisiert`);
              if (fieldUpdates.severity !== undefined) changes.push(`Severity: ${fieldUpdates.severity ?? 'entfernt'}`);
              if (fieldUpdates.tags) changes.push(`Tags: [${fieldUpdates.tags.join(', ')}]`);
              if (fieldUpdates.confidence) changes.push(`Confidence: ${fieldUpdates.confidence}`);
              if (fieldUpdates.affected_departments) changes.push(`Abteilungen: [${fieldUpdates.affected_departments.join(', ')}]`);
              if (fieldUpdates.affected_processes) changes.push(`Prozesse: [${fieldUpdates.affected_processes.join(', ')}]`);
              if (fieldUpdates.stakeholder_level !== undefined) changes.push(`Stakeholder-Level: ${fieldUpdates.stakeholder_level ?? 'entfernt'}`);
              if (note) changes.push(`ORION-Notiz hinzugefügt`);

              logAgentAction({ clientId: targetClientId, agent: 'coordinator', type: 'tool_result', toolName: 'edit_finding', content: `Finding "${target.title}" bearbeitet: ${changes.join(', ')}` });

              return {
                success: true,
                findingTitle: updates.title ?? target.title,
                dimension: target.dimension,
                changes,
                clientDataChanged: true,
                panelControl: { type: 'navigate_tab', tab: 'erkenntnisse' },
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Finding-Bearbeitung fehlgeschlagen' };
            }
          },
        },

        delete_finding: {
          description: 'Löscht ein Finding aus der Ausgangslage (markiert als superseded — kein Hard-Delete). DESTRUKTIVE AKTION: Frage IMMER zur Bestätigung bevor du löschst!',
          inputSchema: z.object({
            findingTitle: z.string().describe('Titel des Findings (fuzzy match, case-insensitive)'),
            dimension: z.enum([
              'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
              'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
            ]).optional().describe('Dimension zur Disambiguierung (optional)'),
            clientName: z.string().optional().describe('Client-Name (optional)'),
          }),
          execute: async ({ findingTitle, dimension, clientName: targetClientName }: {
            findingTitle: string;
            dimension?: string;
            clientName?: string;
          }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              const findings = await loadFindings(
                targetClientId,
                dimension as import('@/types/ausgangslage').AusganglageDimensionKey | undefined
              );

              const normalizedSearch = findingTitle.toLowerCase();
              const matches = findings.filter(f =>
                f.title.toLowerCase().includes(normalizedSearch) ||
                normalizedSearch.includes(f.title.toLowerCase())
              );

              if (matches.length === 0) {
                return {
                  success: false,
                  error: `Finding "${findingTitle}" nicht gefunden.`,
                  availableFindings: findings.slice(0, 10).map(f => ({ title: f.title, dimension: f.dimension })),
                };
              }

              if (matches.length > 1) {
                return {
                  success: false,
                  error: `Mehrere Findings passen zu "${findingTitle}". Bitte präzisiere:`,
                  ambiguousMatches: matches.map(f => ({ title: f.title, dimension: f.dimension, description: f.description.slice(0, 100) })),
                };
              }

              const target = matches[0];
              await deleteFinding(target.id);

              logAgentAction({ clientId: targetClientId, agent: 'coordinator', type: 'tool_result', toolName: 'delete_finding', content: `Finding "${target.title}" (${target.dimension}) gelöscht (superseded)` });

              return {
                success: true,
                deletedFinding: { title: target.title, dimension: target.dimension },
                clientDataChanged: true,
                panelControl: { type: 'navigate_tab', tab: 'erkenntnisse' },
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Finding-Löschung fehlgeschlagen' };
            }
          },
        },

        add_finding: {
          description: 'Fügt ein neues Finding manuell zur Ausgangslage hinzu. Berater-Einschätzung ohne Quellen-Zitate. Fasse das geplante Finding zusammen und frage zur Bestätigung BEVOR du dieses Tool aufrufst.',
          inputSchema: z.object({
            dimension: z.enum([
              'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
              'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
            ]).describe('Dimension (PFLICHT)'),
            title: z.string().describe('Titel der Erkenntnis'),
            description: z.string().describe('Beschreibung der Erkenntnis'),
            severity: z.enum(['critical', 'high', 'medium', 'low']).optional().describe('Severity (nur bei schmerzpunkte relevant)'),
            tags: z.array(z.string()).optional().describe('Tags zur Kategorisierung'),
            affected_departments: z.array(z.string()).optional().describe('Betroffene Abteilungen'),
            affected_processes: z.array(z.string()).optional().describe('Betroffene Prozesse'),
            stakeholder_level: z.enum(['operativ', 'management', 'c-level', 'querschnitt']).optional().describe('Stakeholder-Level'),
            note: z.string().optional().describe('Notiz (wird mit Autor-Attribution gespeichert)'),
            clientName: z.string().optional().describe('Client-Name (optional)'),
          }),
          execute: async ({ dimension, title, description, severity, tags, affected_departments, affected_processes, stakeholder_level, note, clientName: targetClientName }: {
            dimension: string;
            title: string;
            description: string;
            severity?: 'critical' | 'high' | 'medium' | 'low';
            tags?: string[];
            affected_departments?: string[];
            affected_processes?: string[];
            stakeholder_level?: 'operativ' | 'management' | 'c-level' | 'querschnitt';
            note?: string;
            clientName?: string;
          }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              const newFinding = await createManualFinding(targetClientId, {
                dimension: dimension as import('@/types/ausgangslage').AusganglageDimensionKey,
                title,
                description,
                severity: severity ?? null,
                tags,
                affected_departments,
                affected_processes,
                stakeholder_level: stakeholder_level ?? null,
                note: note ? { author: 'ORION', text: note } : null,
              });

              logAgentAction({ clientId: targetClientId, agent: 'coordinator', type: 'tool_result', toolName: 'add_finding', content: `Manuelles Finding hinzugefügt: "${title}" (${dimension})` });

              return {
                success: true,
                findingId: newFinding.id,
                findingTitle: title,
                dimension,
                clientDataChanged: true,
                panelControl: { type: 'navigate_tab', tab: 'erkenntnisse' },
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Finding konnte nicht erstellt werden' };
            }
          },
        },

        get_dashboard_overview: {
          description: 'Ruft Übersicht aller Clients ab mit Ausgangslage-Coverage, Research-Status und Quellen-Anzahl pro Client.',
          inputSchema: z.object({
            activeOnly: z.boolean().optional().describe('Nur aktive Clients'),
          }),
          execute: async ({ activeOnly }: { activeOnly?: boolean }) => {
            try {
              let query = supabase
                .from('clients')
                .select('id, name, industry, current_milestone, is_active, created_at')
                .order('created_at', { ascending: false });

              if (activeOnly) {
                query = query.eq('is_active', true);
              }

              const { data: clients, error } = await query;
              if (error) throw new Error(error.message);

              const overview = await Promise.all((clients ?? []).map(async (client) => {
                const counts = await loadFindingCounts(client.id);
                const allDimensions = ['strategie', 'prozesse', 'daten', 'technologie', 'organisation', 'schmerzpunkte', 'erwartungen', 'rahmenbedingungen'];
                const totalFindings = Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0);
                const coveredDimensions = allDimensions.filter(d => (counts[d as keyof typeof counts] ?? 0) > 0);
                const hasResearchData = await hasResearch(client.id);
                const sources = await loadSources(client.id);

                return {
                  clientId: client.id,
                  name: client.name,
                  industry: client.industry,
                  milestone: client.current_milestone,
                  isActive: client.is_active,
                  totalFindings,
                  coveredDimensions: coveredDimensions.length,
                  hasResearch: hasResearchData,
                  sourceCount: sources.length,
                };
              }));

              return { success: true, clients: overview, totalClients: overview.length };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Dashboard-Abfrage fehlgeschlagen' };
            }
          },
        },

        list_clients: {
          description: 'Listet alle verfügbaren Clients auf. Nützlich für Namens-Auflösung wenn der Nutzer einen Client-Namen nicht genau kennt.',
          inputSchema: z.object({
            reason: z.string().describe('Warum die Client-Liste benötigt wird'),
          }),
          execute: async () => {
            return await listAllClients();
          },
        },

        // =================================================================
        // Research Tools (VEGA — Company Research with Web Search)
        // =================================================================

        run_client_research: {
          description: 'Startet Unternehmens-Research für einen Client. VEGA recherchiert das Unternehmen per Web-Suche über 7 Dimensionen (Profil, Branche, Wettbewerb, Technologie, Regulierung, Herausforderungen, KI-Reife). Erkennt automatisch die Branche. Nutze wenn ein neuer Client angelegt wurde oder der Berater Research anfordert.',
          inputSchema: z.object({
            companyName: z.string().describe('Name des Unternehmens (z.B. "BMW Group", "Siemens AG", "Deeplico")'),
            clientName: z.string().optional().describe('Client-Name falls abweichend vom aktuellen Kontext'),
          }),
          execute: async ({ companyName, clientName: targetClientName }: {
            companyName: string;
            clientName?: string;
          }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              // Log: VEGA starts research
              logAgentAction({ clientId: targetClientId, agent: 'researcher', type: 'tool_call', toolName: 'run_client_research', content: `Research gestartet für "${companyName}"` });

              await markResearchRunning(targetClientId, companyName);

              const startTime = Date.now();
              const result = await runResearch(companyName, null);
              const durationMs = Date.now() - startTime;

              const saved = await saveResearch(
                targetClientId,
                companyName,
                result,
                CLAUDE_MODEL,
                durationMs,
                result.searchCount
              );

              // Auto-update client industry
              if (result.detectedIndustry) {
                await updateDbClient(targetClientId, { industry: result.detectedIndustry });
              }

              // Auto-save research sources as Quellen entries
              if (result.sources && result.sources.length > 0) {
                for (const src of result.sources) {
                  try {
                    await saveSource(
                      targetClientId,
                      'research',
                      src.title || new URL(src.url).hostname,
                      src.citedText || '',
                      { fromResearch: true, url: src.url }
                    );
                  } catch {
                    // Skip individual source save failures
                  }
                }
              }

              const dims = result.dimensions;
              const confidences = Object.values(dims).map((d) => d.confidence);
              const highCount = confidences.filter((c) => c === 'high').length;
              const mediumCount = confidences.filter((c) => c === 'medium').length;

              // Log: VEGA completed research
              logAgentAction({ clientId: targetClientId, agent: 'researcher', type: 'tool_result', toolName: 'run_client_research', content: `Research abgeschlossen für "${companyName}": ${highCount} high, ${mediumCount} medium confidence. Branche: ${result.detectedIndustry ?? 'unbekannt'}`, durationMs, data: { searchCount: result.searchCount, overallConfidence: result.overallConfidence } });

              return {
                success: true,
                researchId: saved.id,
                detectedIndustry: result.detectedIndustry,
                overallConfidence: result.overallConfidence,
                overallSummary: result.overallSummary,
                dimensionConfidences: { high: highCount, medium: mediumCount, low: 7 - highCount - mediumCount },
                searchesUsed: result.searchCount,
                durationMs,
                clientDataChanged: true,
                panelControl: { type: 'navigate_tab', tab: 'profil' },
              };
            } catch (error) {
              // Log: VEGA failed
              logAgentAction({ clientId: targetClientId, agent: 'researcher', type: 'error', toolName: 'run_client_research', content: error instanceof Error ? error.message : 'Research failed' });

              await markResearchFailed(targetClientId, error instanceof Error ? error.message : 'Research failed');
              return { success: false, error: error instanceof Error ? error.message : 'Research fehlgeschlagen' };
            }
          },
        },

        query_research: {
          description: 'Ruft die Unternehmens-Research für einen Client ab. Zeigt alle 7 Dimensionen mit Confidence-Levels.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (optional — nutzt Kontext-Client)'),
          }),
          execute: async ({ clientName: queryClientName }: { clientName?: string }) => {
            let targetClientId = clientId;
            if (queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben.' };
            }

            const research = await loadResearch(targetClientId);
            if (!research || research.status !== 'completed') {
              return {
                success: true,
                hasResearch: false,
                message: 'Keine Unternehmens-Research vorhanden. Soll ich VEGA beauftragen?',
              };
            }

            return {
              success: true,
              hasResearch: true,
              research: {
                companyName: research.company_name,
                detectedIndustry: research.detected_industry,
                overallSummary: research.overall_summary,
                overallConfidence: research.overall_confidence,
                dimensions: research.dimensions,
                searchCount: research.search_count,
                createdAt: research.created_at,
              },
              panelControl: { type: 'navigate_tab', tab: 'übersicht' },
            };
          },
        },

        // =================================================================
        // Client Management Tools (AI-native: agent is the primary path)
        // =================================================================

        create_client: {
          description: 'Legt ein neues Kundenprojekt an. Nutze wenn der Berater einen neuen Kunden/ein neues Projekt starten möchte. Wenn Informationen fehlen (Name, Branche), frage vorher nach — mindestens der Name ist erforderlich.',
          inputSchema: z.object({
            name: z.string().describe('Unternehmensname (z.B. "Siemens AG", "BMW Group")'),
            industry: z.string().optional().describe('Branche (z.B. "Automotive", "Fertigung", "Gesundheit")'),
            contactName: z.string().optional().describe('Name des Ansprechpartners'),
            contactRole: z.string().optional().describe('Rolle des Ansprechpartners (z.B. "CTO", "Head of IT")'),
            contactEmail: z.string().optional().describe('E-Mail des Ansprechpartners'),
          }),
          execute: async ({ name, industry, contactName, contactRole, contactEmail }: {
            name: string;
            industry?: string;
            contactName?: string;
            contactRole?: string;
            contactEmail?: string;
          }) => {
            try {
              // Get current berater ID from auth context
              let beraterId: string | undefined;
              try {
                const { createClient: createAuthClient } = await import('@/lib/supabase/server');
                const authSupabase = await createAuthClient();
                const { data: { user } } = await authSupabase.auth.getUser();
                beraterId = user?.id;
              } catch {
                // Auth not available — proceed without berater assignment
              }

              const newClient = await createDbClient(
                {
                  name: name.trim(),
                  industry: industry?.trim() || '',
                  ...(contactName && contactRole && contactEmail ? {
                    primaryContact: {
                      name: contactName.trim(),
                      role: contactRole.trim(),
                      email: contactEmail.trim().toLowerCase(),
                    },
                  } : {}),
                },
                beraterId
              );

              // Log: ORION created client
              logAgentAction({ clientId: newClient.id, agent: 'coordinator', type: 'tool_result', toolName: 'create_client', content: `Client "${newClient.name}" angelegt${industry ? ` (${industry})` : ''}` });

              return {
                success: true,
                clientId: newClient.id,
                clientName: newClient.name,
                industry: newClient.industry,
                contactName: newClient.contact_name,
                clientDataChanged: true,
                panelControl: { type: 'switch_client', clientId: newClient.id },
                message: `Kundenprojekt "${newClient.name}" erfolgreich angelegt.`,
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Kundenprojekt konnte nicht erstellt werden',
              };
            }
          },
        },

        update_client: {
          description: 'Aktualisiert Client-Daten (Name, Branche, Milestone-Status, Aktiv-Status). Nutze wenn der Berater Kundendaten ändern möchte.',
          inputSchema: z.object({
            clientName: z.string().describe('Name des Clients (fuzzy match)'),
            updates: z.object({
              name: z.string().optional().describe('Neuer Unternehmensname'),
              industry: z.string().optional().describe('Neue Branche'),
              current_milestone: z.enum(['onboarding', 'ws1', 'ws2', 'ws3', 'umsetzung']).optional().describe('Neuer Milestone-Status'),
              is_active: z.boolean().optional().describe('Aktiv-Status (true/false)'),
            }).describe('Felder die aktualisiert werden sollen'),
          }),
          execute: async ({ clientName: targetClientName, updates }: {
            clientName: string;
            updates: {
              name?: string;
              industry?: string;
              current_milestone?: 'onboarding' | 'ws1' | 'ws2' | 'ws3' | 'umsetzung';
              is_active?: boolean;
            };
          }) => {
            try {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return {
                  success: false,
                  error: resolved.error || 'Client nicht gefunden',
                  suggestions: resolved.suggestions?.map(c => c.name),
                };
              }

              const updated = await updateDbClient(resolved.client.id, updates);

              // Build a human-readable summary of what changed
              const changes: string[] = [];
              if (updates.name) changes.push(`Name: "${updates.name}"`);
              if (updates.industry) changes.push(`Branche: "${updates.industry}"`);
              if (updates.current_milestone) changes.push(`Milestone: "${updates.current_milestone}"`);
              if (updates.is_active !== undefined) changes.push(`Status: ${updates.is_active ? 'aktiv' : 'inaktiv'}`);

              // Log: ORION updated client
              logAgentAction({ clientId: resolved.client.id, agent: 'coordinator', type: 'tool_result', toolName: 'update_client', content: `Client "${resolved.client.name}" aktualisiert: ${changes.join(', ')}` });

              return {
                success: true,
                clientId: updated.id,
                clientName: updated.name,
                changes,
                clientDataChanged: true,
                updatedData: {
                  name: updated.name,
                  industry: updated.industry,
                  current_milestone: updated.current_milestone,
                  is_active: updated.is_active,
                },
                panelControl: { type: 'switch_client', clientId: updated.id },
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Update fehlgeschlagen',
              };
            }
          },
        },

        archive_client: {
          description: 'Archiviert ein Kundenprojekt (setzt is_active auf false). Destruktive Aktion — nutze nur wenn der Berater explizit archivieren will. Frage IMMER zur Bestätigung bevor du dieses Tool aufrufst.',
          inputSchema: z.object({
            clientName: z.string().describe('Name des Clients (fuzzy match)'),
            reason: z.string().describe('Grund für die Archivierung (wird geloggt)'),
          }),
          execute: async ({ clientName: targetClientName }: { clientName: string; reason: string }) => {
            try {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return {
                  success: false,
                  error: resolved.error || 'Client nicht gefunden',
                  suggestions: resolved.suggestions?.map(c => c.name),
                };
              }

              // Check if already archived by fetching full client data
              const fullClient = await getDbClient(resolved.client.id);
              if (!fullClient.is_active) {
                return {
                  success: false,
                  error: `Client "${resolved.client.name}" ist bereits archiviert.`,
                };
              }

              const archived = await archiveDbClient(resolved.client.id);

              // Log: ORION archived client
              logAgentAction({ clientId: resolved.client.id, agent: 'coordinator', type: 'tool_result', toolName: 'archive_client', content: `Client "${archived.name}" archiviert` });

              return {
                success: true,
                clientId: archived.id,
                clientName: archived.name,
                clientDataChanged: true,
                panelControl: { type: 'switch_client', clientId: '' }, // Navigate to dashboard
                message: `Kundenprojekt "${archived.name}" wurde archiviert.`,
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Archivierung fehlgeschlagen',
              };
            }
          },
        },

        // =================================================================
        // Contact Management Tools
        // =================================================================

        add_contact: {
          description: 'Fügt einen Ansprechpartner zu einem Client hinzu. Nutze wenn der Berater Kontaktdaten hinterlegen möchte. Mindestens der Name ist erforderlich.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (fuzzy match). Falls leer, wird der aktuelle Client-Kontext verwendet.'),
            name: z.string().describe('Name des Ansprechpartners'),
            role: z.string().optional().describe('Rolle/Position (z.B. "Geschaeftsführer", "CTO", "Head of IT")'),
            email: z.string().optional().describe('E-Mail-Adresse'),
            phone: z.string().optional().describe('Telefonnummer'),
            isPrimary: z.boolean().optional().describe('Hauptansprechpartner (default: false, wird true wenn erster Kontakt)'),
          }),
          execute: async ({ clientName: targetClientName, name: contactName, role, email, phone, isPrimary }: {
            clientName?: string;
            name: string;
            role?: string;
            email?: string;
            phone?: string;
            isPrimary?: boolean;
          }) => {
            let targetClientId = clientId;
            let resolvedClientName = clientName;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return {
                  success: false,
                  error: resolved.error || 'Client nicht gefunden',
                  suggestions: resolved.suggestions?.map(c => c.name),
                };
              }
              targetClientId = resolved.client.id;
              resolvedClientName = resolved.client.name;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              // Check if this is the first contact — auto-set as primary
              const existingContacts = await listDbContacts(targetClientId);
              const shouldBePrimary = isPrimary ?? existingContacts.length === 0;

              const contact = await addDbContact(targetClientId, {
                name: contactName.trim(),
                role: role?.trim(),
                email: email?.trim().toLowerCase(),
                phone: phone?.trim(),
                isPrimary: shouldBePrimary,
              });

              // Log: ORION added contact
              logAgentAction({ clientId: targetClientId, agent: 'coordinator', type: 'tool_result', toolName: 'add_contact', content: `Kontakt "${contactName}" hinzugefügt${role ? ` (${role})` : ''}` });

              return {
                success: true,
                contactId: contact.id,
                contactName: contact.name,
                contactRole: contact.role,
                contactEmail: contact.email,
                isPrimary: contact.is_primary,
                clientName: resolvedClientName,
                clientDataChanged: true,
                totalContacts: existingContacts.length + 1,
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Kontakt konnte nicht hinzugefügt werden',
              };
            }
          },
        },

        update_contact: {
          description: 'Aktualisiert einen bestehenden Ansprechpartner. Nutze wenn der Berater Kontaktdaten ändern möchte.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (fuzzy match). Falls leer, wird der aktuelle Client-Kontext verwendet.'),
            contactName: z.string().describe('Name des Ansprechpartners (fuzzy match zur Identifikation)'),
            updates: z.object({
              name: z.string().optional().describe('Neuer Name'),
              role: z.string().optional().describe('Neue Rolle'),
              email: z.string().optional().describe('Neue E-Mail'),
              phone: z.string().optional().describe('Neue Telefonnummer'),
              isPrimary: z.boolean().optional().describe('Als Hauptansprechpartner setzen'),
            }).describe('Felder die aktualisiert werden sollen'),
          }),
          execute: async ({ clientName: targetClientName, contactName: searchName, updates }: {
            clientName?: string;
            contactName: string;
            updates: { name?: string; role?: string; email?: string; phone?: string; isPrimary?: boolean };
          }) => {
            let targetClientId = clientId;
            let resolvedClientName = clientName;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return {
                  success: false,
                  error: resolved.error || 'Client nicht gefunden',
                  suggestions: resolved.suggestions?.map(c => c.name),
                };
              }
              targetClientId = resolved.client.id;
              resolvedClientName = resolved.client.name;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              // Find the contact by fuzzy name match
              const contacts = await listDbContacts(targetClientId);
              const normalizedSearch = searchName.toLowerCase();
              const match = contacts.find(c =>
                c.name.toLowerCase().includes(normalizedSearch) ||
                normalizedSearch.includes(c.name.toLowerCase())
              );

              if (!match) {
                return {
                  success: false,
                  error: `Kontakt "${searchName}" nicht gefunden.`,
                  availableContacts: contacts.map(c => ({ name: c.name, role: c.role })),
                };
              }

              // If setting as primary, unset existing primary first
              if (updates.isPrimary) {
                const currentPrimary = contacts.find(c => c.is_primary && c.id !== match.id);
                if (currentPrimary) {
                  await updateDbContact(currentPrimary.id, { isPrimary: false });
                }
              }

              const updated = await updateDbContact(match.id, updates);

              const changes: string[] = [];
              if (updates.name) changes.push(`Name: "${updates.name}"`);
              if (updates.role) changes.push(`Rolle: "${updates.role}"`);
              if (updates.email) changes.push(`E-Mail: "${updates.email}"`);
              if (updates.phone) changes.push(`Telefon: "${updates.phone}"`);
              if (updates.isPrimary !== undefined) changes.push(`Hauptkontakt: ${updates.isPrimary ? 'ja' : 'nein'}`);

              return {
                success: true,
                contactId: updated.id,
                contactName: updated.name,
                changes,
                clientName: resolvedClientName,
                clientDataChanged: true,
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Kontakt-Update fehlgeschlagen',
              };
            }
          },
        },

        delete_contact: {
          description: 'Löscht einen Ansprechpartner von einem Client. DESTRUKTIVE AKTION: Frage IMMER zur Bestätigung bevor du löschst!',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (fuzzy match). Falls leer, wird der aktuelle Client-Kontext verwendet.'),
            contactName: z.string().describe('Name des Ansprechpartners (fuzzy match zur Identifikation)'),
          }),
          execute: async ({ clientName: targetClientName, contactName: searchName }: {
            clientName?: string;
            contactName: string;
          }) => {
            let targetClientId = clientId;
            let resolvedClientName = clientName;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return {
                  success: false,
                  error: resolved.error || 'Client nicht gefunden',
                  suggestions: resolved.suggestions?.map(c => c.name),
                };
              }
              targetClientId = resolved.client.id;
              resolvedClientName = resolved.client.name;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              const contacts = await listDbContacts(targetClientId);
              const normalizedSearch = searchName.toLowerCase();
              const match = contacts.find(c =>
                c.name.toLowerCase().includes(normalizedSearch) ||
                normalizedSearch.includes(c.name.toLowerCase())
              );

              if (!match) {
                return {
                  success: false,
                  error: `Kontakt "${searchName}" nicht gefunden.`,
                  availableContacts: contacts.map(c => ({ name: c.name, role: c.role })),
                };
              }

              await deleteDbContact(match.id);

              // Log: ORION deleted contact
              logAgentAction({ clientId: targetClientId, agent: 'coordinator', type: 'tool_result', toolName: 'delete_contact', content: `Kontakt "${match.name}" gelöscht` });

              return {
                success: true,
                deletedContact: { name: match.name, role: match.role },
                clientName: resolvedClientName,
                clientDataChanged: true,
                remainingContacts: contacts.length - 1,
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Kontakt konnte nicht gelöscht werden',
              };
            }
          },
        },

        query_contacts: {
          description: 'Ruft alle Ansprechpartner und Teilnehmer eines Clients ab. Gruppiert nach Typ (Ansprechpartner vs. Workshop-Teilnehmer). Nutze wenn der Berater nach Kontakten fragt oder eine Übersicht braucht.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (fuzzy match). Falls leer, wird der aktuelle Client-Kontext verwendet.'),
          }),
          execute: async ({ clientName: targetClientName }: {
            clientName?: string;
          }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return {
                  success: false,
                  error: resolved.error || 'Client nicht gefunden',
                  suggestions: resolved.suggestions?.map(c => c.name),
                };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              const contacts = await listDbContacts(targetClientId);

              const ansprechpartner = contacts.filter(c => c.contact_type === 'ansprechpartner');
              const teilnehmer = contacts.filter(c => c.contact_type === 'teilnehmer');

              return {
                success: true,
                totalContacts: contacts.length,
                ansprechpartner: ansprechpartner.map(c => ({
                  id: c.id,
                  name: c.name,
                  role: c.role,
                  email: c.email,
                  phone: c.phone,
                  isPrimary: c.is_primary,
                  notes: c.notes,
                })),
                teilnehmer: teilnehmer.map(c => ({
                  id: c.id,
                  name: c.name,
                  role: c.role,
                  email: c.email,
                  phone: c.phone,
                  notes: c.notes,
                })),
                panelControl: { type: 'navigate_tab', tab: 'profil' },
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Kontakte konnten nicht abgerufen werden',
              };
            }
          },
        },

        // =================================================================
        // Analysis Tools (SCOUT — Ausgangslage Extraction)
        // =================================================================

        extract_insights: {
          description: 'Analysiert eine Quelle mit SCOUT und extrahiert Findings in 8 Dimensionen (Ausgangslage v3). Nutze NACH save_source wenn der Nutzer die Analyse bestätigt hat.',
          inputSchema: z.object({
            sourceId: z.string().optional().describe('ID einer gespeicherten Quelle (bevorzugt — nach save_source)'),
            transcript: z.string().optional().describe('Alternativ: Direkter Transkript-Text (Rueckwaertskompatibilitaet)'),
            clientName: z.string().optional().describe('Client-Name (optional)'),
          }),
          execute: async ({ sourceId, transcript, clientName: targetClientName }: { sourceId?: string; transcript?: string; clientName?: string }) => {
            // Resolve the target client
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }

            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              let sourceContent: string;
              let resolvedSourceId: string | undefined = sourceId;

              if (sourceId) {
                // Load source content from DB
                const source = await getSource(sourceId);
                if (!source) {
                  return { success: false, error: `Quelle mit ID "${sourceId}" nicht gefunden.` };
                }

                // Hard-guard: prevent re-analysis of already completed sources
                const sourceStatus = (source.metadata as Record<string, unknown>)?.status;
                if (sourceStatus === 'completed') {
                  return {
                    success: false,
                    error: `Die Quelle "${source.name}" wurde bereits analysiert. Eine erneute Analyse ist nicht nötig. Nutze query_findings um die bestehenden Erkenntnisse abzurufen, oder query_sources um andere unanalysierte Quellen zu finden.`,
                    alreadyAnalyzed: true,
                    sourceName: source.name,
                  };
                }
                if (sourceStatus === 'analyzing') {
                  return {
                    success: false,
                    error: `Die Quelle "${source.name}" wird gerade analysiert. Bitte warte bis die laufende Analyse abgeschlossen ist.`,
                    currentlyAnalyzing: true,
                    sourceName: source.name,
                  };
                }

                sourceContent = source.content;
                // Mark source as analyzing
                await updateSourceMetadata(sourceId, { status: 'analyzing' });
              } else if (transcript) {
                // Direct transcript text (backward compat)
                sourceContent = transcript;
                // Parse embedded filename format from chat-view
                const headerMatch = transcript.match(/^---\n(.+?)\n---\n([\s\S]*)$/);
                if (headerMatch) {
                  sourceContent = headerMatch[2];
                }
              } else {
                return { success: false, error: 'Entweder sourceId oder transcript muss angegeben werden.' };
              }

              // Log: SCOUT starts analysis
              logAgentAction({ clientId: targetClientId, agent: 'analyst', type: 'tool_call', toolName: 'extract_insights', content: `Ausgangslage-Analyse gestartet${resolvedSourceId ? ` (Quelle: ${sourceId})` : ' (direkter Text)'}` });

              // ── Ausgangslage extraction (SCOUT v2) ──
              // Load existing findings for accumulation context
              const existingFindings = await loadFindingContext(targetClientId);

              // Determine source name for citations
              let resolvedSourceName = 'Unbekannte Quelle';
              if (resolvedSourceId) {
                const src = await getSource(resolvedSourceId);
                if (src) resolvedSourceName = src.name;
              }

              const ausgangslageResult = await runAusgangslageExtraction(
                sourceContent,
                resolvedSourceName,
                'transcript',
                existingFindings
              );

              // ── SENTINEL: Automatic QA verification (non-blocking) ──
              let verificationResult: import('@/types/ausgangslage').VerificationResult | null = null;
              try {
                verificationResult = await runFindingsVerification(
                  sourceContent,
                  ausgangslageResult,
                  resolvedSourceName,
                  resolvedSourceId ? 'transcript' : 'document'
                );
              } catch (verificationError) {
                console.error('SENTINEL verification failed (non-blocking):', verificationError);
                // Verification is non-blocking — extraction succeeds even if SENTINEL fails
              }

              // Save findings with accumulation (append, don't replace)
              const accResult = await saveFindings(
                targetClientId,
                ausgangslageResult.findings,
                resolvedSourceId ?? '',
                resolvedSourceName
              );

              // ── Auto-create contacts from identified speakers ──
              let contactsCreated = 0;
              if (ausgangslageResult.identified_speakers?.length > 0) {
                try {
                  const existingContacts = await listDbContacts(targetClientId);
                  const existingNames = new Set(
                    existingContacts.map((c) => c.name.toLowerCase().trim())
                  );

                  for (const speaker of ausgangslageResult.identified_speakers) {
                    const normalizedName = speaker.name.toLowerCase().trim();
                    if (!existingNames.has(normalizedName)) {
                      await addDbContact(targetClientId, {
                        name: speaker.name,
                        role: speaker.role ?? undefined,
                        contactType: 'teilnehmer',
                      });
                      existingNames.add(normalizedName);
                      contactsCreated++;
                    }
                  }
                } catch (contactError) {
                  console.error('Failed to auto-create contacts:', contactError);
                  // Non-critical — don't fail the extraction
                }
              }

              // Update source metadata if we have a sourceId
              if (resolvedSourceId) {
                const findingsByDim: Record<string, number> = {};
                for (const f of ausgangslageResult.findings) {
                  findingsByDim[f.dimension] = (findingsByDim[f.dimension] ?? 0) + 1;
                }

                // Count findings by type for backward-compatible metadata
                const schmerzpunkteCount = findingsByDim['schmerzpunkte'] ?? 0;
                const prozesseCount = findingsByDim['prozesse'] ?? 0;

                // Build structured interviewee from identified speakers
                const primarySpeaker = ausgangslageResult.identified_speakers?.[0] ?? null;
                const interviewee = primarySpeaker ? {
                  name: primarySpeaker.name,
                  role: primarySpeaker.role,
                  department: primarySpeaker.department,
                  perspective: null, // Filled by backfill or future extraction
                } : null;

                // Extract topic keywords from findings dimensions
                const topics = Object.keys(findingsByDim).filter(d => findingsByDim[d] > 0);

                await updateSourceMetadata(resolvedSourceId, {
                  status: 'completed',
                  extracted_at: new Date().toISOString(),
                  // Structured interview fields
                  interviewee,
                  summary: ausgangslageResult.source_summary,
                  topics,
                  // Backward-compatible extraction results
                  extraction_results: {
                    pain_points: schmerzpunkteCount,
                    processes: prozesseCount,
                    opportunities: 0,
                    summary: ausgangslageResult.source_summary,
                  },
                  ausgangslage_results: {
                    total_findings: ausgangslageResult.findings.length,
                    created: accResult.created,
                    updated: accResult.updated,
                    contested: accResult.contested,
                    by_dimension: findingsByDim,
                    source_summary: ausgangslageResult.source_summary,
                  },
                });
              }

              // Log: SCOUT completed analysis
              logAgentAction({ clientId: targetClientId, agent: 'analyst', type: 'tool_result', toolName: 'extract_insights', content: `Analyse abgeschlossen: ${ausgangslageResult.findings.length} Findings (${accResult.created} neu, ${accResult.updated} aktualisiert)`, data: { findingsTotal: ausgangslageResult.findings.length, created: accResult.created, updated: accResult.updated, contactsCreated } });

              return {
                success: true,
                findings: ausgangslageResult.findings.length,
                findingsCreated: accResult.created,
                findingsUpdated: accResult.updated,
                contactsCreated,
                identifiedSpeakers: ausgangslageResult.identified_speakers,
                summary: ausgangslageResult.source_summary,
                clientDataChanged: true,
                panelControl: { type: 'navigate_tab', tab: 'erkenntnisse' },
                // ── SENTINEL verification results ──
                verification: verificationResult ? {
                  qualityScore: verificationResult.quality_score,
                  summary: verificationResult.summary,
                  verifiedCount: verificationResult.finding_verifications.filter(v => v.status === 'verified').length,
                  flaggedCount: verificationResult.finding_verifications.filter(v => v.status === 'flagged').length,
                  rejectedCount: verificationResult.finding_verifications.filter(v => v.status === 'rejected').length,
                  missedInsightsCount: verificationResult.missed_insights.length,
                  consistencyIssueCount: verificationResult.consistency_issues.length,
                  flaggedFindings: verificationResult.finding_verifications
                    .filter(v => v.status === 'flagged' || v.status === 'rejected')
                    .map(v => ({
                      title: v.finding_title,
                      status: v.status,
                      quoteAccuracy: v.quote_accuracy,
                      dimensionCorrect: v.dimension_correct,
                      issues: v.issues,
                      suggestion: v.suggestion,
                    })),
                  missedInsights: verificationResult.missed_insights.map(m => ({
                    quote: m.quote.slice(0, 200),
                    dimension: m.suggested_dimension,
                    description: m.description,
                  })),
                  consistencyIssues: verificationResult.consistency_issues,
                } : null,
              };
            } catch (error) {
              // Log: SCOUT failed
              logAgentAction({ clientId: targetClientId, agent: 'analyst', type: 'error', toolName: 'extract_insights', content: error instanceof Error ? error.message : 'Extraction failed' });

              return {
                success: false,
                error: error instanceof Error ? error.message : 'Extraction failed',
              };
            }
          },
        },

        // =================================================================
        // Source Management Tools (AI-native: agent is the primary path)
        // =================================================================

        save_source: {
          description: 'Speichert eine Quelle (Transkript, Fragebogen, Dokument, etc.) permanent für einen Client. PFLICHT bei jeder Nachricht mit [AKTION ERFORDERLICH: tempContentId=...] Marker! Ohne diesen Aufruf geht der Text nach 1h verloren. Nutze tempContentId bei langen Texten, content bei kurzen.',
          inputSchema: z.object({
            content: z.string().optional().describe('Der Inhalt der Quelle (NUR fuer kurze Texte). Bei langen Texten mit tempContentId NICHT den gekuerzten Preview hier einfuegen!'),
            tempContentId: z.string().optional().describe('ID des vorgespeicherten Inhalts aus dem Temp-Store (bei langen Texten mit tempContentId=... Marker)'),
            sourceType: z.enum(['transcript', 'questionnaire', 'research', 'document', 'other']).describe('Typ der Quelle'),
            sourceName: z.string().describe('Name/Titel der Quelle'),
            clientName: z.string().optional().describe('Client-Name (optional, nutzt Kontext-Client)'),
          }),
          execute: async ({ content, tempContentId, sourceType, sourceName, clientName: targetClientName }: {
            content?: string;
            tempContentId?: string;
            sourceType: 'transcript' | 'questionnaire' | 'research' | 'document' | 'other';
            sourceName: string;
            clientName?: string;
          }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              // Resolve content: either from temp store or directly provided
              let resolvedContent: string;

              if (tempContentId) {
                const temp = await consumeTempContent(tempContentId);
                if (!temp) {
                  return { success: false, error: `Temp-Content "${tempContentId}" nicht gefunden oder bereits abgelaufen. Bitte den Nutzer bitten, den Text erneut einzufügen.` };
                }
                resolvedContent = temp.content;
              } else if (content) {
                resolvedContent = content;
              } else {
                return { success: false, error: 'Entweder content oder tempContentId muss angegeben werden.' };
              }

              // Parse metadata for transcripts
              const metadata: Record<string, unknown> = {};
              if (sourceType === 'transcript') {
                Object.assign(metadata, parseTranscriptMetadata(resolvedContent));
              }

              const saved = await saveSource(targetClientId, sourceType, sourceName, resolvedContent, metadata);

              // Log: ORION saved source
              const wordCount = resolvedContent.split(/\s+/).filter(Boolean).length;
              logAgentAction({ clientId: targetClientId, agent: 'coordinator', type: 'tool_result', toolName: 'save_source', content: `Quelle "${sourceName}" gespeichert (${sourceType}, ${wordCount} Wörter${tempContentId ? ', via temp-store' : ''})` });

              return {
                success: true,
                sourceId: saved.id,
                sourceName: saved.name,
                sourceType: saved.type,
                wordCount,
                panelControl: { type: 'navigate_tab', tab: 'daten' },
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Quelle konnte nicht gespeichert werden' };
            }
          },
        },

        delete_source: {
          description: 'Löscht eine Quelle von einem Client. Destruktive Aktion — nutze nur wenn der Nutzer explizit löschen will und bestätigt hat.',
          inputSchema: z.object({
            sourceName: z.string().describe('Name der Quelle (fuzzy match)'),
            clientName: z.string().optional().describe('Client-Name (optional, nutzt Kontext-Client)'),
          }),
          execute: async ({ sourceName, clientName: targetClientName }: { sourceName: string; clientName?: string }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden' };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              const sources = await loadSources(targetClientId);
              // Fuzzy match: case-insensitive includes
              const normalizedSearch = sourceName.toLowerCase();
              const match = sources.find((s) =>
                s.name.toLowerCase().includes(normalizedSearch) ||
                normalizedSearch.includes(s.name.toLowerCase())
              );
              if (!match) {
                const available = sources.map((s) => s.name).slice(0, 5);
                return {
                  success: false,
                  error: `Quelle "${sourceName}" nicht gefunden.`,
                  availableSources: available,
                };
              }

              await deleteSource(match.id);

              // Log: ORION deleted source
              logAgentAction({ clientId: targetClientId, agent: 'coordinator', type: 'tool_result', toolName: 'delete_source', content: `Quelle "${match.name}" gelöscht` });

              return {
                success: true,
                deletedSourceName: match.name,
                deletedSourceType: match.type,
                panelControl: { type: 'navigate_tab', tab: 'daten' },
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Löschen fehlgeschlagen' };
            }
          },
        },

        query_sources: {
          description: 'Listet alle gespeicherten Quellen eines Clients auf (Transkripte, Fragebögen, Dokumente, Research). Zeigt ID, Name, Typ und Analyse-Status. Nutze dieses Tool um eine sourceId zu finden bevor du extract_insights aufrufst — z.B. wenn der Nutzer sagt "analysiere das Interview" und die Quelle bereits gespeichert ist.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (optional, nutzt Kontext-Client)'),
            sourceType: z.enum(['transcript', 'questionnaire', 'research', 'document', 'other']).optional().describe('Filtern nach Quellen-Typ'),
          }),
          execute: async ({ clientName: queryClientName, sourceType }: { clientName?: string; sourceType?: string }) => {
            let targetClientId = clientId;
            if (queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden', suggestions: resolved.suggestions?.map(c => c.name) };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              let sources = await loadSources(targetClientId);

              // Filter by type if specified
              if (sourceType) {
                sources = sources.filter((s) => s.type === sourceType);
              }

              return {
                success: true,
                totalSources: sources.length,
                sources: sources.map((s) => ({
                  id: s.id,
                  name: s.name,
                  type: s.type,
                  analysisStatus: (s.metadata as Record<string, unknown>)?.status ?? 'not_analyzed',
                  createdAt: s.created_at,
                })),
                panelControl: { type: 'navigate_tab', tab: 'daten' },
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Quellen-Abfrage fehlgeschlagen' };
            }
          },
        },

        read_source: {
          description: 'Liest den vollständigen Text einer gespeicherten Quelle (Transkript, Fragebogen, Dokument). Nutze dieses Tool wenn du den Originaltext nachschlagen musst — z.B. um Zitate zu verifizieren, Details nachzulesen oder Fragen zum Inhalt zu beantworten. Gibt den kompletten Text plus Metadaten zurück.',
          inputSchema: z.object({
            sourceId: z.string().describe('ID der Quelle (aus query_sources)'),
          }),
          execute: async ({ sourceId: targetSourceId }: { sourceId: string }) => {
            try {
              const source = await getSource(targetSourceId);
              if (!source) {
                return { success: false, error: `Quelle mit ID "${targetSourceId}" nicht gefunden.` };
              }

              const wordCount = source.content.split(/\s+/).filter(Boolean).length;
              const metadata = source.metadata as Record<string, unknown> | null;

              return {
                success: true,
                sourceId: source.id,
                name: source.name,
                type: source.type,
                content: source.content,
                wordCount,
                analysisStatus: metadata?.status ?? 'not_analyzed',
                createdAt: source.created_at,
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Quelle konnte nicht gelesen werden' };
            }
          },
        },

        // =================================================================
        // Strategic Overview Tools (ATLAS — Cross-dimensional Synthesis)
        // =================================================================

        run_strategic_overview: {
          description: 'Erstellt das strategische Gesamtbild mit ATLAS. Synthetisiert alle Erkenntnisse-Findings zu: Kernherausforderung, cross-dimensionale Muster, Ursache-Wirkungs-Ketten, Hebelpunkte und Handlungsfelder (Opportunity Clusters). Benötigt mindestens 5 aktive Findings. Nutze wenn genug Erkenntnisse vorliegen und der Berater das Gesamtbild anfordert oder bestätigt.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (optional — nutzt Kontext-Client)'),
            reason: z.string().describe('Kurze Begründung warum das Gesamtbild jetzt erstellt wird'),
          }),
          execute: async ({ clientName: targetClientName }: { clientName?: string; reason: string }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden', suggestions: resolved.suggestions?.map(c => c.name) };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              // Load all active findings
              const findings = await loadFindings(targetClientId);
              if (findings.length < 5) {
                return {
                  success: false,
                  error: `Nicht genügend Findings für das strategische Gesamtbild (${findings.length}/5 Minimum). Analysiere weitere Quellen zuerst.`,
                  currentFindings: findings.length,
                  minimumRequired: 5,
                };
              }

              // Log: ATLAS starts strategic overview
              logAgentAction({ clientId: targetClientId, agent: 'synthesizer', type: 'tool_call', toolName: 'run_strategic_overview', content: `Strategisches Gesamtbild gestartet (${findings.length} Findings)` });

              // Load company context + dimension summaries in parallel
              const [client, research, dimensionSummaries] = await Promise.all([
                getDbClient(targetClientId),
                loadResearch(targetClientId),
                loadDimensionSummaries(targetClientId),
              ]);

              const startTime = Date.now();
              const result = await runStrategicOverview({
                findings,
                dimensionSummaries,
                companyContext: {
                  name: client.name,
                  industry: client.industry,
                },
                research: research ? {
                  dimensions: research.dimensions,
                  overallSummary: research.overall_summary,
                  detectedIndustry: research.detected_industry,
                } : null,
              });
              const durationMs = Date.now() - startTime;

              // Save to DB
              const { version } = await saveStrategicOverview(targetClientId, result);

              // Log: ATLAS completed strategic overview
              logAgentAction({
                clientId: targetClientId,
                agent: 'synthesizer',
                type: 'tool_result',
                toolName: 'run_strategic_overview',
                content: `Strategisches Gesamtbild v${version} abgeschlossen: ${result.core_challenges.length} Kernherausforderungen, ${result.strategic_tensions.length} Spannungsfelder, ${result.leverage_points.length} Hebelpunkte. Confidence: ${result.confidence}.`,
                durationMs,
                data: {
                  version,
                  coreChallenges: result.core_challenges.length,
                  tensions: result.strategic_tensions.length,
                  leveragePoints: result.leverage_points.length,
                  knowledgeGaps: result.knowledge_gaps.length,
                  confidence: result.confidence,
                },
              });

              return {
                success: true,
                version,
                coreChallenges: result.core_challenges.map((c: { statement: string }) => c.statement),
                tensionCount: result.strategic_tensions.length,
                tensions: result.strategic_tensions.map((t: { title: string }) => t.title),
                leveragePointCount: result.leverage_points.length,
                leveragePoints: result.leverage_points.map((lp: { title: string; feasibility: string }) => ({ title: lp.title, feasibility: lp.feasibility })),
                confidence: result.confidence,
                knowledgeGaps: result.knowledge_gaps.map((g: { gap_type: string; dimension: string; gap_description: string; recommendation: string }) => ({ type: g.gap_type, dimension: g.dimension, description: g.gap_description, recommendation: g.recommendation })),
                methodologyNote: result.methodology_note,
                durationMs,
                clientDataChanged: true,
                panelControl: { type: 'navigate_tab', tab: 'gesamtbild' },
              };
            } catch (error) {
              // Log: ATLAS failed
              logAgentAction({ clientId: targetClientId, agent: 'synthesizer', type: 'error', toolName: 'run_strategic_overview', content: error instanceof Error ? error.message : 'Strategic overview failed' });

              return { success: false, error: error instanceof Error ? error.message : 'Strategisches Gesamtbild fehlgeschlagen' };
            }
          },
        },

        query_strategic_overview: {
          description: 'Ruft das aktuelle strategische Gesamtbild v3 eines Clients ab: Kernherausforderungen, Spannungsfelder, Hebelpunkte und Handlungsfelder. Navigiert zum Gesamtbild-Tab.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (optional — nutzt Kontext-Client)'),
            includeDetails: z.boolean().optional().describe('Auch Tensions, Leverage Points und Knowledge Gaps mitladen (default: true)'),
          }),
          execute: async ({ clientName: queryClientName, includeDetails }: { clientName?: string; includeDetails?: boolean }) => {
            let targetClientId = clientId;
            if (queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden', suggestions: resolved.suggestions?.map(c => c.name) };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              const overview = await loadStrategicOverview(targetClientId);
              if (!overview) {
                const findings = await loadFindings(targetClientId);
                return {
                  success: true,
                  hasOverview: false,
                  findingsAvailable: findings.length,
                  canRunOverview: findings.length >= 5,
                  message: findings.length >= 5
                    ? `Kein Gesamtbild vorhanden, aber ${findings.length} Findings verfügbar. Soll ich ATLAS beauftragen?`
                    : `Kein Gesamtbild vorhanden. Erst ${findings.length}/5 Findings — analysiere weitere Quellen.`,
                };
              }

              const hasNewerFindings = await hasFindingsNewerThanOverview(targetClientId);
              const showDetails = includeDetails !== false;

              const result: Record<string, unknown> = {
                success: true,
                hasOverview: true,
                version: overview.version,
                confidence: overview.confidence,
                isOutdated: hasNewerFindings,
                coreChallenges: overview.core_challenges.map(c => ({
                  statement: c.statement,
                  elaboration: c.elaboration,
                })),
                internalAssessment: overview.internal_assessment,
                maturityProfile: overview.maturity_profile,
                marketContext: overview.market_context,
                handlungsfelder: overview.opportunity_clusters.map(oc => ({
                  id: oc.id,
                  title: oc.title,
                  priority: oc.priority,
                  executiveSummary: oc.executive_summary,
                  soWhat: oc.so_what,
                  measureTypes: oc.suggested_measure_types,
                  status: oc.status,
                  consultantNote: oc.consultant_note,
                })),
                knowledgeGaps: overview.knowledge_gaps.filter(g => !g.resolved).map(g => ({
                  id: g.id,
                  type: g.gap_type,
                  dimension: g.dimension,
                  description: g.gap_description,
                  recommendation: g.recommendation,
                })),
                methodologyNote: overview.methodology_note,
              };

              if (showDetails) {
                result.tensions = overview.strategic_tensions.map(t => ({
                  title: t.title,
                  description: t.description,
                  whyBlocking: t.why_blocking,
                }));
                result.leveragePoints = overview.leverage_points.map(lp => ({
                  title: lp.title,
                  description: lp.description,
                  multiplierEffect: lp.multiplier_effect,
                  feasibility: lp.feasibility,
                }));
              }

              if (hasNewerFindings) {
                result.outdatedWarning = 'Es gibt neuere Findings seit dem letzten Gesamtbild. Eine Aktualisierung mit run_strategic_overview wird empfohlen.';
              }

              return {
                ...result,
                panelControl: { type: 'navigate_tab', tab: 'gesamtbild' },
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Gesamtbild-Abfrage fehlgeschlagen' };
            }
          },
        },

        // =================================================================
        // Strategy Tools (COMPASS)
        // =================================================================

        run_strategy: {
          description: 'Erstellt die vollständige Strategie mit COMPASS. Synthetisiert das Gesamtbild (ATLAS) zu: Strategische These, Zielbild, Handlungsfelder (P1/P2/P3), Top 5 Empfehlungen, Detail pro Handlungsfeld, Connection Matrix und Szenarien. Benötigt ein vorhandenes Gesamtbild (ATLAS). Nutze wenn der Berater die Strategie anfordert oder bestätigt.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (optional — nutzt Kontext-Client)'),
            reason: z.string().describe('Kurze Begründung warum die Strategie jetzt erstellt wird'),
          }),
          execute: async ({ clientName: targetClientName }: { clientName?: string; reason: string }) => {
            let targetClientId = clientId;
            if (targetClientName) {
              const resolved = await resolveClient(targetClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden', suggestions: resolved.suggestions?.map(c => c.name) };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben. Bitte gib den Client-Namen an.' };
            }

            try {
              // Check prerequisite: ATLAS Gesamtbild must exist
              const overview = await loadStrategicOverview(targetClientId);
              if (!overview) {
                return {
                  success: false,
                  error: 'Kein Gesamtbild vorhanden. ATLAS muss zuerst das Gesamtbild erstellen (run_strategic_overview).',
                };
              }

              // Log: COMPASS starts strategy
              logAgentAction({ clientId: targetClientId, agent: 'strategist', type: 'tool_call', toolName: 'run_strategy', content: `Strategie-Entwicklung gestartet (Gesamtbild v${overview.version}, ${overview.leverage_points.length} Hebelpunkte)` });

              // Load full context in parallel
              const [findings, client, research] = await Promise.all([
                loadFindings(targetClientId),
                getDbClient(targetClientId),
                loadResearch(targetClientId),
              ]);

              const startTime = Date.now();
              const result = await runStrategy({
                overview,
                findings,
                companyContext: {
                  name: client.name,
                  industry: client.industry,
                },
                research: research ? {
                  dimensions: research.dimensions,
                  overallSummary: research.overall_summary,
                  detectedIndustry: research.detected_industry,
                } : null,
              });
              const durationMs = Date.now() - startTime;

              // Save to DB (v3)
              const { version } = await saveStrategyV3Result(targetClientId, result);

              // Log: COMPASS completed
              logAgentAction({
                clientId: targetClientId,
                agent: 'strategist',
                type: 'tool_result',
                toolName: 'run_strategy',
                content: `Strategie v${version} (4-Bewegungen) abgeschlossen: "${result.these.central_thesis.slice(0, 100)}..." ${result.initiativen.initiatives.length} Initiativen. Confidence: ${result.konfidenz.overall_confidence}.`,
                durationMs,
                data: {
                  version,
                  initiatives: result.initiativen.initiatives.length,
                  confidence: result.konfidenz.overall_confidence,
                },
              });

              return {
                success: true,
                version,
                centralThesis: result.these.central_thesis,
                kiPositioning: result.these.ki_positioning,
                initiatives: result.initiativen.initiatives.map((init) => ({ rank: init.rank, title: init.title, ki_type: init.ki_type, quick_win: init.quick_win })),
                confidence: result.konfidenz.overall_confidence,
                knowledgeGaps: result.konfidenz.knowledge_gaps_actionable.length,
                humanReviewMarkers: result.konfidenz.human_review_markers.length,
                durationMs,
                clientDataChanged: true,
                panelControl: { type: 'navigate_tab', tab: 'strategie' },
              };
            } catch (error) {
              // Log: COMPASS failed
              logAgentAction({ clientId: targetClientId, agent: 'strategist', type: 'error', toolName: 'run_strategy', content: error instanceof Error ? error.message : 'Strategy generation failed' });

              return { success: false, error: error instanceof Error ? error.message : 'Strategie-Entwicklung fehlgeschlagen' };
            }
          },
        },

        query_strategy: {
          description: 'Ruft die aktuelle Strategie eines Clients ab: 4-Bewegungen (These, Logik, Initiativen, Konfidenz). Navigiert zum Strategie-Tab.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Client-Name (optional — nutzt Kontext-Client)'),
          }),
          execute: async ({ clientName: queryClientName }: { clientName?: string }) => {
            let targetClientId = clientId;
            if (queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (!resolved.success || !resolved.client) {
                return { success: false, error: resolved.error || 'Client nicht gefunden', suggestions: resolved.suggestions?.map(c => c.name) };
              }
              targetClientId = resolved.client.id;
            }
            if (!targetClientId) {
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              const strategy = await loadStrategyResult(targetClientId);
              if (!strategy) {
                // Check if Gesamtbild exists to give helpful suggestion
                const overview = await loadStrategicOverview(targetClientId);
                return {
                  success: true,
                  hasStrategy: false,
                  hasOverview: !!overview,
                  message: overview
                    ? 'Keine Strategie vorhanden, aber Gesamtbild existiert. Soll ich COMPASS beauftragen die Strategie zu entwickeln?'
                    : 'Weder Strategie noch Gesamtbild vorhanden. Zuerst muss ATLAS das Gesamtbild erstellen.',
                };
              }

              const isOutdated = await hasOverviewNewerThanStrategy(targetClientId);

              let result: Record<string, unknown>;

              if (isV3StrategyData(strategy)) {
                // v3: 4-Bewegungen
                const v3 = reconstructV3FromDb(strategy, strategy.action_fields);
                result = {
                  success: true,
                  hasStrategy: true,
                  version: strategy.version,
                  isOutdated,
                  format: '4-Bewegungen',
                  centralThesis: v3.these.central_thesis,
                  kiPositioning: v3.these.ki_positioning,
                  kiRolle: v3.these.ki_rolle,
                  viaNegativa: v3.these.via_negativa.map(vn => vn.what_not),
                  competitiveContext: v3.logik.competitive_context,
                  maturityBand: v3.logik.maturity_assessment.maturity_band,
                  maturityLevel: v3.logik.maturity_assessment.average_level,
                  initiatives: v3.initiativen.initiatives.map(init => ({
                    rank: init.rank,
                    title: init.title,
                    ki_type: init.ki_type,
                    quick_win: init.quick_win,
                    confidence: init.confidence_band,
                  })),
                  confidence: v3.konfidenz.overall_confidence,
                  knowledgeGaps: v3.konfidenz.knowledge_gaps_actionable.length,
                  humanReviewMarkers: v3.konfidenz.human_review_markers.length,
                  methodologyNote: v3.konfidenz.methodology_note,
                };
              } else {
                // v2 legacy
                result = {
                  success: true,
                  hasStrategy: true,
                  version: strategy.version,
                  confidence: strategy.confidence,
                  isOutdated,
                  thesis: strategy.thesis,
                  vision: strategy.vision,
                  actionFields: strategy.action_fields.map(f => ({
                    title: f.title,
                    priority: f.priority,
                    so_what: f.so_what,
                    measureCount: f.measures.length,
                    consultantNote: f.consultant_note,
                  })),
                  top5: (strategy.top5 as Array<{ rank: number; title: string; quick_win: boolean; type?: string; confidence_band: string }>).map(r => ({
                    rank: r.rank,
                    title: r.title,
                    quick_win: r.quick_win,
                    type: r.type,
                    confidence: r.confidence_band,
                  })),
                  scenarioCount: (strategy.scenarios as unknown[])?.length ?? 0,
                  riskCount: (strategy.connection_matrix as { strategic_risks?: unknown[] })?.strategic_risks?.length ?? 0,
                  methodologyNote: strategy.methodology_note,
                };
              }

              if (isOutdated) {
                result.outdatedWarning = 'Das Gesamtbild wurde seit der letzten Strategie aktualisiert. Eine Neuberechnung mit run_strategy wird empfohlen.';
              }

              return {
                ...result,
                panelControl: { type: 'navigate_tab', tab: 'strategie' },
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Strategie-Abfrage fehlgeschlagen' };
            }
          },
        },

        control_panel: {
          description: 'Steuert das UI — navigiert zu Clients, wechselt Tabs, oder hebt Elemente hervor. Nutze dieses Tool wenn der Nutzer etwas sehen oder irgendwohin navigieren möchte.',
          inputSchema: z.object({
            action: z.enum(['navigate_to_client', 'navigate_tab', 'highlight_item', 'show_overview', 'go_to_dashboard']).describe('Die auszuführende Aktion'),
            clientName: z.string().optional().describe('Name des Clients für navigate_to_client'),
            tab: z.enum(['übersicht', 'profil', 'erkenntnisse', 'gesamtbild', 'strategie', 'roadmap', 'daten', 'artefakte']).optional().describe('Ziel-Tab für navigate_tab'),
            itemId: z.string().optional().describe('ID des Elements für highlight_item'),
            itemType: z.enum(['painpoint', 'process', 'opportunity', 'usecase', 'theme', 'source']).optional().describe('Typ des Elements für highlight_item'),
          }),
          execute: async ({ action, clientName: targetClientName, tab, itemId, itemType }: { action: string; clientName?: string; tab?: string; itemId?: string; itemType?: string }) => {
            // Build the panel control event
            let panelControl: Record<string, unknown>;

            switch (action) {
              case 'navigate_to_client':
                if (!targetClientName) return { success: false, error: 'clientName ist erforderlich für navigate_to_client' };
                // Resolve client name to ID
                const resolved = await resolveClient(targetClientName);
                if (!resolved.success || !resolved.client) {
                  return {
                    success: false,
                    error: resolved.error || 'Client nicht gefunden',
                    suggestions: resolved.suggestions?.map(c => c.name),
                  };
                }
                panelControl = { type: 'switch_client', clientId: resolved.client.id };
                return {
                  success: true,
                  panelControl,
                  message: `Navigiere zu Client "${resolved.client.name}"`,
                  clientId: resolved.client.id,
                  clientName: resolved.client.name,
                };
              case 'go_to_dashboard':
                panelControl = { type: 'switch_client', clientId: '' }; // Empty = dashboard
                return {
                  success: true,
                  panelControl,
                  message: 'Navigiere zum Dashboard',
                  navigateTo: '/',
                };
              case 'navigate_tab':
                if (!tab) return { success: false, error: 'Tab ist erforderlich für navigate_tab' };
                panelControl = { type: 'navigate_tab', tab };
                break;
              case 'highlight_item':
                if (!itemId || !itemType) return { success: false, error: 'itemId und itemType sind erforderlich für highlight_item' };
                panelControl = { type: 'highlight_item', itemId, itemType };
                break;
              case 'show_overview':
                panelControl = { type: 'show_overview' };
                break;
              default:
                return { success: false, error: 'Unbekannte Aktion' };
            }

            return {
              success: true,
              panelControl,
              message: action === 'navigate_tab'
                ? `Panel wechselt zu "${tab}"`
                : action === 'highlight_item'
                  ? `Element "${itemId}" wird hervorgehoben`
                  : 'Panel zeigt Übersicht',
            };
          },
        },
      };

    // Filter tools for specialist agents
    const allowedToolNames = isSpecialistChat ? SPECIALIST_TOOLS[activeAgentId] : null;
    const tools = allowedToolNames
      ? Object.fromEntries(Object.entries(allTools).filter(([name]) => allowedToolNames.includes(name)))
      : allTools;

    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: systemPrompt,
      messages: modelMessages,
      stopWhen: stepCountIs(5),
      tools,
      onFinish: async ({ text }) => {
        if (text && (hasClientContext || hasSessionContext)) {
          saveMessage({
            client_id: hasClientContext ? clientId : undefined,
            session_id: hasSessionContext ? sessionId : undefined,
            role: 'assistant',
            content: text,
            agent_identity: activeAgentId,
          }).catch((err) => console.error('Failed to save assistant message:', err));
        }
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    console.error('Unified Chat API error:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Unified chat request failed' },
      { status: 500 }
    );
  }
}
