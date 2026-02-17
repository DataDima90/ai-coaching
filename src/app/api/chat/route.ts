import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { CONVERSATIONAL_SYSTEM_PROMPT } from '@/lib/agents/conversational-coordinator';
import { saveMessage } from '@/lib/db/messages';
import { loadPipelineResults } from '@/lib/db/pipeline-results';
import { CLAUDE_MODEL } from '@/lib/claude';
import { saveSource, updateSourceMetadata } from '@/lib/db/sources';
import { parseTranscriptMetadata } from '@/lib/utils/transcript-metadata';
import { runSequence } from '@/lib/agents/sequence-runner';
import { getAvailableSequences } from '@/lib/agents/sequences';
import {
  queryClientStatus,
  queryPainPoints,
  queryUseCases,
  getDashboardOverview,
  queryProcesses,
  queryOpportunities,
} from '@/lib/tools/query-tools';
import type { ClientDataSummary, SequenceState, InputType } from '@/types/agent-registry';
import type { SourceType } from '@/types/sources';

// Map InputType to SourceType for DB persistence (notes → other)
function toSourceType(inputType: string): SourceType {
  const map: Record<string, SourceType> = {
    transcript: 'transcript',
    questionnaire: 'questionnaire',
    notes: 'other',
    document: 'document',
  };
  return map[inputType] ?? 'other';
}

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

/**
 * Build dynamic sequence tools based on client pipeline status.
 * ORION gets different tools depending on what data already exists.
 */
function buildSequenceTools(clientId: string, clientData: ClientDataSummary) {
  const available = getAvailableSequences(clientData);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tools: Record<string, any> = {};

  for (const seq of available) {
    const toolName = `run_${seq.id.replace(/-/g, '_')}`;

    if (seq.id === 'analyse-source') {
      tools[toolName] = {
        description: seq.description,
        inputSchema: z.object({
          sourceText: z.string().describe('The full source text to analyze (transcript, questionnaire, notes, or document)'),
          sourceType: z.enum(['transcript', 'questionnaire', 'notes', 'document']).default('transcript').describe('Type of source being analyzed'),
        }),
        execute: async ({ sourceText, sourceType }: { sourceText: string; sourceType: string }) => {
          try {
            // Extract filename if embedded by chat-view (---\nFilename\n---\nContent)
            let sourceName = `Quelle ${new Date().toLocaleDateString('de-DE')}`;
            let sourceContent = sourceText;
            const headerMatch = sourceText.match(/^---\n(.+?)\n---\n([\s\S]*)$/);
            if (headerMatch) {
              sourceName = headerMatch[1];
              sourceContent = headerMatch[2];
            }

            // Save source to DB first
            const transcriptMeta = parseTranscriptMetadata(sourceContent);
            const savedSource = await saveSource(
              clientId,
              toSourceType(sourceType),
              sourceName,
              sourceContent,
              { ...transcriptMeta, status: 'analyzing' }
            );

            // Run the sequence: SCOUT → SPARK
            const initialState: SequenceState = {
              source: sourceContent,
              sourceType: sourceType as InputType,
            };
            const result = await runSequence('analyse-source', initialState, { clientId, sequenceId: 'analyse-source' });

            // Update source metadata with result
            await updateSourceMetadata(savedSource.id, {
              status: result.success ? 'completed' : 'failed',
              analyzed_at: new Date().toISOString(),
              sequence_result: {
                success: result.success,
                completedAgents: result.completedAgents,
                totalDurationMs: result.totalDurationMs,
                painPoints: result.state.extraction?.painPoints.length ?? 0,
                processes: result.state.extraction?.processes.length ?? 0,
                opportunities: result.state.extraction?.opportunities.length ?? 0,
                useCases: result.state.useCases?.length ?? 0,
              },
            });

            if (!result.success) {
              return {
                success: false,
                error: result.error,
                completedAgents: result.completedAgents,
                failedAgent: result.failedAgent,
              };
            }

            return {
              success: true,
              summary: result.summary,
              completedAgents: result.completedAgents,
              totalDurationMs: result.totalDurationMs,
              extraction: {
                painPoints: result.state.extraction?.painPoints.length ?? 0,
                processes: result.state.extraction?.processes.length ?? 0,
                opportunities: result.state.extraction?.opportunities.length ?? 0,
                summary: result.state.extraction?.summary,
              },
              useCases: {
                count: result.state.useCases?.length ?? 0,
                titles: result.state.useCases?.map((uc) => uc.title) ?? [],
              },
            };
          } catch (error) {
            return { success: false, error: error instanceof Error ? error.message : 'Sequence failed' };
          }
        },
      };
    } else if (seq.id === 'brainstorm-use-cases') {
      tools[toolName] = {
        description: seq.description,
        inputSchema: z.object({
          context: z.string().describe('Kurze Begruendung warum neues Brainstorming gestartet wird'),
        }),
        execute: async () => {
          try {
            const pipelineResults = await loadPipelineResults(clientId);
            if (!pipelineResults?.extraction) {
              return { success: false, error: 'Keine Erkenntnisse vorhanden. Zuerst run_analyse_source ausführen.' };
            }
            const initialState: SequenceState = {
              extraction: pipelineResults.extraction,
            };
            const result = await runSequence('brainstorm-use-cases', initialState, { clientId, sequenceId: 'brainstorm-use-cases' });

            if (!result.success) {
              return { success: false, error: result.error, completedAgents: result.completedAgents };
            }

            return {
              success: true,
              summary: result.summary,
              useCases: result.state.useCases?.length ?? 0,
              titles: result.state.useCases?.map((uc) => uc.title) ?? [],
            };
          } catch (error) {
            return { success: false, error: error instanceof Error ? error.message : 'Brainstorming failed' };
          }
        },
      };
    }
  }

  return tools;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { messages, clientId } = body;

    if (!clientId || typeof clientId !== 'string') {
      return Response.json({ error: 'clientId is required' }, { status: 400 });
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: 'messages array is required' }, { status: 400 });
    }

    // Save the latest user message to Supabase (non-blocking — don't fail the request)
    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role === 'user') {
      const content = extractContent(lastMessage);
      if (content) {
        saveMessage({
          client_id: clientId,
          role: 'user',
          content,
        }).catch((err) => console.error('Failed to save user message:', err));
      }
    }

    // Load client pipeline status for dynamic tool selection
    const statusResult = await queryClientStatus(clientId);
    // Check if research exists for this client
    const { hasResearch: clientHasResearch } = await import('@/lib/db/research');
    const researchExists = await clientHasResearch(clientId);

    const clientData: ClientDataSummary = statusResult.success && statusResult.data
      ? {
          hasResearch: researchExists,
          hasExtraction: statusResult.data.extraction_id !== null,
          hasUseCases: statusResult.data.use_case_count > 0,
          hasEvaluations: statusResult.data.evaluated_count > 0,
          hasRankings: statusResult.data.ranked_count > 0,
          useCaseCount: statusResult.data.use_case_count || 0,
          painPointCount: statusResult.data.pain_point_count || 0,
        }
      : { hasResearch: false, hasExtraction: false, hasUseCases: false, hasEvaluations: false, hasRankings: false, useCaseCount: 0, painPointCount: 0 };

    const systemPrompt = CONVERSATIONAL_SYSTEM_PROMPT;

    // Convert UIMessage[] (from TextStreamChatTransport) to ModelMessage[] (for streamText)
    const modelMessages = await convertToModelMessages(messages);

    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: systemPrompt,
      messages: modelMessages,
      stopWhen: stepCountIs(5),
      tools: {
        // =================================================================
        // Sequence Tools — dynamic based on client pipeline status
        // =================================================================
        ...buildSequenceTools(clientId, clientData),

        // =================================================================
        // Panel Control — UI navigation
        // =================================================================
        control_panel: {
          description: 'Steuert das Results Panel im UI — wechselt Tabs oder hebt Elemente hervor. Nutze dieses Tool wenn der Nutzer bestimmte Daten sehen möchte (z.B. "Zeig mir die Use Cases", "Geh zu den Erkenntnissen").',
          inputSchema: z.object({
            action: z.enum(['navigate_tab', 'highlight_item', 'show_overview']).describe('Die auszuführende Aktion'),
            tab: z.enum(['übersicht', 'profil', 'ausgangslage', 'handlungsfelder', 'roadmap', 'daten', 'artefakte']).optional().describe('Ziel-Tab für navigate_tab'),
            itemId: z.string().optional().describe('ID des Elements für highlight_item'),
            itemType: z.enum(['painpoint', 'process', 'opportunity', 'usecase', 'theme', 'source']).optional().describe('Typ des Elements für highlight_item'),
          }),
          execute: async ({ action, tab, itemId, itemType }) => {
            let panelControl: Record<string, unknown>;

            switch (action) {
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

        // =================================================================
        // Query Tools — for autonomous data access (unchanged)
        // =================================================================

        query_client_status: {
          description: 'Ruft den Pipeline-Status für diesen Client ab. Liefert Zusammenfassung und Counts (Pain Points, Use Cases, Evaluations, Rankings). IMMER ZUERST aufrufen wenn der Nutzer nach Daten fragt.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum der Status abgefragt wird'),
          }),
          execute: async () => {
            return await queryClientStatus(clientId);
          },
        },

        query_pain_points: {
          description: 'Ruft Pain Points für diesen Client ab. Optional filterbar nach Severity (high/medium/low) oder Limit.',
          inputSchema: z.object({
            severity: z.enum(['high', 'medium', 'low']).optional().describe('Filter nach Schweregrad'),
            limit: z.number().optional().describe('Maximale Anzahl Ergebnisse'),
          }),
          execute: async ({ severity, limit }: { severity?: 'high' | 'medium' | 'low'; limit?: number }) => {
            return await queryPainPoints(clientId, { severity, limit });
          },
        },

        query_processes: {
          description: 'Ruft identifizierte Prozesse für diesen Client ab. Zeigt Prozessschritte und Ineffizienzen.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum Prozesse abgefragt werden'),
          }),
          execute: async () => {
            return await queryProcesses(clientId);
          },
        },

        query_opportunities: {
          description: 'Ruft identifizierte Opportunities für diesen Client ab.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum Opportunities abgefragt werden'),
          }),
          execute: async () => {
            return await queryOpportunities(clientId);
          },
        },

        query_use_cases: {
          description: 'Ruft Use Cases für diesen Client ab, inkl. Evaluations und Rankings wenn vorhanden. Filterbar nach Top-5, Mindest-Feasibility oder Mindest-Business-Impact.',
          inputSchema: z.object({
            topFiveOnly: z.boolean().optional().describe('Nur Top 5 Use Cases abrufen'),
            minFeasibility: z.number().optional().describe('Mindest-Feasibility-Score (1-10)'),
            minBusinessImpact: z.number().optional().describe('Mindest-Business-Impact-Score (1-10)'),
            limit: z.number().optional().describe('Maximale Anzahl Ergebnisse'),
          }),
          execute: async ({ topFiveOnly, minFeasibility, minBusinessImpact, limit }: {
            topFiveOnly?: boolean;
            minFeasibility?: number;
            minBusinessImpact?: number;
            limit?: number;
          }) => {
            return await queryUseCases(clientId, { topFiveOnly, minFeasibility, minBusinessImpact, limit });
          },
        },

        get_dashboard_overview: {
          description: 'Ruft Übersicht aller Clients ab (für Dashboard-Modus). Zeigt Pipeline-Status pro Client.',
          inputSchema: z.object({
            activeOnly: z.boolean().optional().describe('Nur aktive Clients'),
          }),
          execute: async ({ activeOnly }: { activeOnly?: boolean }) => {
            return await getDashboardOverview({ activeOnly });
          },
        },
      },
      onFinish: async ({ text }) => {
        if (text) {
          saveMessage({
            client_id: clientId,
            role: 'assistant',
            content: text,
            agent_identity: 'coordinator',
          }).catch((err) => console.error('Failed to save assistant message:', err));
        }
      },
    });

    return result.toTextStreamResponse();
  } catch (error) {
    console.error('Chat API error:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Chat request failed' },
      { status: 500 }
    );
  }
}
