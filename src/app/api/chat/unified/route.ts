import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { buildUnifiedSystemPrompt } from '@/lib/agents/conversational-coordinator';
import { saveMessage } from '@/lib/db/messages';
import { runExtraction } from '@/lib/stages/extract';
import { generateUseCases } from '@/lib/stages/generate';
import { evaluateUseCases } from '@/lib/stages/evaluate';
import { rankUseCases } from '@/lib/stages/rank';
import { savePipelineResults, loadPipelineResults } from '@/lib/db/pipeline-results';
import { EvaluatedUseCase, RankedUseCase } from '@/types/pipeline';
import { CLAUDE_MODEL } from '@/lib/claude';
import { supabase } from '@/lib/db/supabase';
import {
  unifiedQueryClientStatus,
  unifiedQueryPainPoints,
  unifiedQueryUseCases,
  unifiedQueryProcesses,
  unifiedQueryOpportunities,
  getDashboardOverview,
  listAllClients,
  resolveClient,
} from '@/lib/tools/query-tools';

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
    const { messages, clientId, sessionId } = body;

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

    // Build unified system prompt with context
    const systemPrompt = buildUnifiedSystemPrompt({
      clientId: hasClientContext ? clientId : undefined,
      clientName: clientName ?? undefined,
      pageName: hasClientContext ? 'Client Page' : 'Dashboard',
    });

    // Convert UIMessage[] (from TextStreamChatTransport) to ModelMessage[] (for streamText)
    const modelMessages = await convertToModelMessages(messages);

    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: systemPrompt,
      messages: modelMessages,
      stopWhen: stepCountIs(5), // Allow tool calls and follow-up responses (up to 5 steps)
      tools: {
        // =================================================================
        // Unified Query Tools (work with any client from any page)
        // =================================================================

        query_client_status: {
          description: 'Ruft den Pipeline-Status fuer einen Client ab. Optional: clientName um einen anderen Client abzufragen. Navigiert automatisch zum Client wenn ein anderer Client abgefragt wird.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum der Status abgefragt wird'),
            clientName: z.string().optional().describe('Name des Clients (optional - wenn nicht angegeben, wird der aktuelle Kontext-Client verwendet)'),
            navigate: z.boolean().optional().describe('Automatisch zur Client-Seite navigieren (default: true bei Cross-Client Query)'),
          }),
          execute: async ({ clientName: queryClientName, navigate }: { reason: string; clientName?: string; navigate?: boolean }) => {
            const result = await unifiedQueryClientStatus({
              clientNameOrId: queryClientName,
              defaultClientId: hasClientContext ? clientId : undefined,
            });

            // Add navigation if querying a different client
            const shouldNavigate = navigate !== false && queryClientName && result.success;
            if (shouldNavigate) {
              const resolved = await resolveClient(queryClientName);
              if (resolved.success && resolved.client) {
                return {
                  ...result,
                  panelControl: { type: 'switch_client', clientId: resolved.client.id },
                };
              }
            }
            return result;
          },
        },

        query_pain_points: {
          description: 'Ruft Pain Points fuer einen Client ab. Optional: clientName um einen anderen Client abzufragen. Navigiert automatisch zum Client und zum Erkenntnisse-Tab.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Name des Clients (optional - wenn nicht angegeben, wird der aktuelle Kontext-Client verwendet)'),
            severity: z.enum(['high', 'medium', 'low']).optional().describe('Filter nach Schweregrad'),
            limit: z.number().optional().describe('Maximale Anzahl Ergebnisse'),
            navigate: z.boolean().optional().describe('Automatisch zur Client-Seite navigieren (default: true bei Cross-Client Query)'),
          }),
          execute: async ({ clientName: queryClientName, severity, limit, navigate }: { clientName?: string; severity?: 'high' | 'medium' | 'low'; limit?: number; navigate?: boolean }) => {
            const result = await unifiedQueryPainPoints(
              {
                clientNameOrId: queryClientName,
                defaultClientId: hasClientContext ? clientId : undefined,
              },
              { severity, limit }
            );

            // Add navigation if querying (cross-client or from dashboard)
            const shouldNavigate = navigate !== false && result.success;
            if (shouldNavigate && queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (resolved.success && resolved.client) {
                return {
                  ...result,
                  panelControl: { type: 'switch_client', clientId: resolved.client.id, tab: 'erkenntnisse' },
                };
              }
            }
            // If on client page, just switch tab
            if (shouldNavigate && hasClientContext) {
              return {
                ...result,
                panelControl: { type: 'navigate_tab', tab: 'erkenntnisse' },
              };
            }
            return result;
          },
        },

        query_processes: {
          description: 'Ruft identifizierte Prozesse fuer einen Client ab. Optional: clientName um einen anderen Client abzufragen. Navigiert zum Erkenntnisse Tab.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum Prozesse abgefragt werden'),
            clientName: z.string().optional().describe('Name des Clients (optional)'),
            navigate: z.boolean().optional().describe('Automatisch zur Client-Seite navigieren'),
          }),
          execute: async ({ clientName: queryClientName, navigate }: { reason: string; clientName?: string; navigate?: boolean }) => {
            const result = await unifiedQueryProcesses({
              clientNameOrId: queryClientName,
              defaultClientId: hasClientContext ? clientId : undefined,
            });

            const shouldNavigate = navigate !== false && result.success;
            if (shouldNavigate && queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (resolved.success && resolved.client) {
                return {
                  ...result,
                  panelControl: { type: 'switch_client', clientId: resolved.client.id, tab: 'erkenntnisse' },
                };
              }
            }
            if (shouldNavigate && hasClientContext) {
              return {
                ...result,
                panelControl: { type: 'navigate_tab', tab: 'erkenntnisse' },
              };
            }
            return result;
          },
        },

        query_opportunities: {
          description: 'Ruft identifizierte Opportunities fuer einen Client ab. Optional: clientName um einen anderen Client abzufragen. Navigiert zum Erkenntnisse Tab.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum Opportunities abgefragt werden'),
            clientName: z.string().optional().describe('Name des Clients (optional)'),
            navigate: z.boolean().optional().describe('Automatisch zur Client-Seite navigieren'),
          }),
          execute: async ({ clientName: queryClientName, navigate }: { reason: string; clientName?: string; navigate?: boolean }) => {
            const result = await unifiedQueryOpportunities({
              clientNameOrId: queryClientName,
              defaultClientId: hasClientContext ? clientId : undefined,
            });

            const shouldNavigate = navigate !== false && result.success;
            if (shouldNavigate && queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (resolved.success && resolved.client) {
                return {
                  ...result,
                  panelControl: { type: 'switch_client', clientId: resolved.client.id, tab: 'erkenntnisse' },
                };
              }
            }
            if (shouldNavigate && hasClientContext) {
              return {
                ...result,
                panelControl: { type: 'navigate_tab', tab: 'erkenntnisse' },
              };
            }
            return result;
          },
        },

        query_use_cases: {
          description: 'Ruft Use Cases fuer einen Client ab. Optional: clientName um einen anderen Client abzufragen. Navigiert automatisch zum Use Cases Tab.',
          inputSchema: z.object({
            clientName: z.string().optional().describe('Name des Clients (optional)'),
            topFiveOnly: z.boolean().optional().describe('Nur Top 5 Use Cases abrufen'),
            minFeasibility: z.number().optional().describe('Mindest-Feasibility-Score (1-10)'),
            minBusinessImpact: z.number().optional().describe('Mindest-Business-Impact-Score (1-10)'),
            limit: z.number().optional().describe('Maximale Anzahl Ergebnisse'),
            navigate: z.boolean().optional().describe('Automatisch zur Client-Seite navigieren'),
          }),
          execute: async ({ clientName: queryClientName, topFiveOnly, minFeasibility, minBusinessImpact, limit, navigate }: {
            clientName?: string;
            topFiveOnly?: boolean;
            minFeasibility?: number;
            minBusinessImpact?: number;
            limit?: number;
            navigate?: boolean;
          }) => {
            const result = await unifiedQueryUseCases(
              {
                clientNameOrId: queryClientName,
                defaultClientId: hasClientContext ? clientId : undefined,
              },
              { topFiveOnly, minFeasibility, minBusinessImpact, limit }
            );

            const shouldNavigate = navigate !== false && result.success;
            if (shouldNavigate && queryClientName) {
              const resolved = await resolveClient(queryClientName);
              if (resolved.success && resolved.client) {
                return {
                  ...result,
                  panelControl: { type: 'switch_client', clientId: resolved.client.id, tab: 'anwendungsfaelle' },
                };
              }
            }
            // If on client page, just switch tab
            if (shouldNavigate && hasClientContext) {
              return {
                ...result,
                panelControl: { type: 'navigate_tab', tab: 'anwendungsfaelle' },
              };
            }
            return result;
          },
        },

        get_dashboard_overview: {
          description: 'Ruft Uebersicht aller Clients ab. Zeigt Pipeline-Status pro Client.',
          inputSchema: z.object({
            activeOnly: z.boolean().optional().describe('Nur aktive Clients'),
          }),
          execute: async ({ activeOnly }: { activeOnly?: boolean }) => {
            return await getDashboardOverview({ activeOnly });
          },
        },

        list_clients: {
          description: 'Listet alle verfuegbaren Clients auf. Nuetzlich fuer Namens-Aufloesung wenn der Nutzer einen Client-Namen nicht genau kennt.',
          inputSchema: z.object({
            reason: z.string().describe('Warum die Client-Liste benoetigt wird'),
          }),
          execute: async () => {
            return await listAllClients();
          },
        },

        // =================================================================
        // Pipeline Tools (require specific client context)
        // =================================================================

        extract_insights: {
          description: 'Analyzes a NEW interview transcript and extracts structured insights. ONLY use when the user shares a new transcript (long text >200 words). Requires clientName to know which client to save results for.',
          inputSchema: z.object({
            transcript: z.string().describe('The full interview transcript text to analyze'),
            clientName: z.string().optional().describe('Client name to save results for (uses context client if not specified)'),
          }),
          execute: async ({ transcript, clientName: targetClientName }: { transcript: string; clientName?: string }) => {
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
              const extraction = await runExtraction(transcript);
              await savePipelineResults(targetClientId, { extraction });
              return {
                success: true,
                painPoints: extraction.painPoints.length,
                processes: extraction.processes.length,
                opportunities: extraction.opportunities.length,
                summary: extraction.summary,
                details: extraction,
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Extraction failed',
              };
            }
          },
        },

        generate_use_cases: {
          description: 'Generates 8-15 AI/GenAI use cases from previously extracted insights. Only call after extract_insights has completed.',
          inputSchema: z.object({
            context: z.string().describe('Brief description of why generation is being triggered'),
            clientName: z.string().optional().describe('Client name (uses context client if not specified)'),
          }),
          execute: async ({ clientName: targetClientName }: { context: string; clientName?: string }) => {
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
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              const results = await loadPipelineResults(targetClientId);
              if (!results?.extraction) {
                return { success: false, error: 'No extraction results found. Run extract_insights first.' };
              }
              const genResult = await generateUseCases(results.extraction);
              if (!genResult.success || !genResult.data) {
                return { success: false, error: genResult.errors?.join(', ') || 'Generation failed' };
              }
              await savePipelineResults(targetClientId, { use_cases: genResult.data });
              return {
                success: true,
                count: genResult.data.length,
                titles: genResult.data.map((uc) => uc.title),
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Generation failed' };
            }
          },
        },

        evaluate_use_cases: {
          description: 'Evaluates generated use cases for feasibility, business impact, and technical complexity. Only call after generate_use_cases has completed.',
          inputSchema: z.object({
            context: z.string().describe('Brief description of why evaluation is being triggered'),
            clientName: z.string().optional().describe('Client name (uses context client if not specified)'),
          }),
          execute: async ({ clientName: targetClientName }: { context: string; clientName?: string }) => {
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
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              const results = await loadPipelineResults(targetClientId);
              if (!results?.extraction || !results?.use_cases) {
                return { success: false, error: 'Need extraction and use cases first.' };
              }
              const evalResult = await evaluateUseCases(results.use_cases, results.extraction.summary);
              if (!evalResult.success || !evalResult.data) {
                return { success: false, error: evalResult.errors?.join(', ') || 'Evaluation failed' };
              }
              // Build EvaluatedUseCase[] by joining evaluations with use cases
              const evaluatedUseCases: EvaluatedUseCase[] = results.use_cases
                .map((uc) => {
                  const evaluation = evalResult.data!.find((e) => e.useCaseId === uc.id);
                  return { useCase: uc, evaluation: evaluation! };
                })
                .filter((euc) => euc.evaluation);
              await savePipelineResults(targetClientId, { evaluated_use_cases: evaluatedUseCases });
              return {
                success: true,
                count: evaluatedUseCases.length,
                summary: evaluatedUseCases.map((euc) => ({
                  title: euc.useCase.title,
                  feasibility: euc.evaluation.feasibility.score,
                  impact: euc.evaluation.businessImpact.score,
                })),
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Evaluation failed' };
            }
          },
        },

        rank_use_cases: {
          description: 'Ranks evaluated use cases and identifies Top 5 with transparent methodology. Only call after evaluate_use_cases has completed.',
          inputSchema: z.object({
            context: z.string().describe('Brief description of why ranking is being triggered'),
            clientName: z.string().optional().describe('Client name (uses context client if not specified)'),
          }),
          execute: async ({ clientName: targetClientName }: { context: string; clientName?: string }) => {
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
              return { success: false, error: 'Kein Client angegeben.' };
            }

            try {
              const results = await loadPipelineResults(targetClientId);
              if (!results?.extraction || !results?.evaluated_use_cases) {
                return { success: false, error: 'Need extraction and evaluated use cases first.' };
              }
              const rankResult = await rankUseCases(results.evaluated_use_cases, results.extraction.summary);
              if (!rankResult.success || !rankResult.data) {
                return { success: false, error: rankResult.errors?.join(', ') || 'Ranking failed' };
              }
              // Build full RankedUseCase[] and RankingResult by joining
              const rankedUseCases: RankedUseCase[] = rankResult.data.rankedUseCases
                .map((raw) => {
                  const euc = results.evaluated_use_cases!.find((e) => e.useCase.id === raw.useCaseId);
                  return {
                    rank: raw.rank,
                    useCase: euc!.useCase,
                    evaluation: euc!.evaluation,
                    isTopFive: raw.isTopFive,
                    rankingRationale: raw.rankingRationale,
                    compositeScore: raw.compositeScore,
                  };
                })
                .filter((ruc) => ruc.useCase);
              const ranking = {
                rankedUseCases,
                methodology: rankResult.data.methodology,
                clientPriorities: rankResult.data.clientPriorities,
                scoringBreakdown: rankResult.data.scoringBreakdown,
              };
              await savePipelineResults(targetClientId, { ranking });
              const topFive = rankedUseCases.filter((ruc) => ruc.isTopFive);
              return {
                success: true,
                totalRanked: rankedUseCases.length,
                topFive: topFive.map((ruc) => ({ rank: ruc.rank, title: ruc.useCase.title, score: ruc.compositeScore })),
                methodology: rankResult.data.methodology,
              };
            } catch (error) {
              return { success: false, error: error instanceof Error ? error.message : 'Ranking failed' };
            }
          },
        },

        control_panel: {
          description: 'Steuert das UI — navigiert zu Clients, wechselt Tabs, oder hebt Elemente hervor. Nutze dieses Tool wenn der Nutzer etwas sehen oder irgendwohin navigieren moechte.',
          inputSchema: z.object({
            action: z.enum(['navigate_to_client', 'navigate_tab', 'highlight_item', 'show_overview', 'go_to_dashboard']).describe('Die auszufuehrende Aktion'),
            clientName: z.string().optional().describe('Name des Clients fuer navigate_to_client'),
            tab: z.enum(['uebersicht', 'erkenntnisse', 'anwendungsfaelle', 'loesungen', 'roadmap', 'artefakte', 'quellen']).optional().describe('Ziel-Tab fuer navigate_tab'),
            itemId: z.string().optional().describe('ID des Elements fuer highlight_item'),
            itemType: z.enum(['painpoint', 'process', 'opportunity', 'usecase', 'theme', 'source']).optional().describe('Typ des Elements fuer highlight_item'),
          }),
          execute: async ({ action, clientName: targetClientName, tab, itemId, itemType }) => {
            // Build the panel control event
            let panelControl: Record<string, unknown>;

            switch (action) {
              case 'navigate_to_client':
                if (!targetClientName) return { success: false, error: 'clientName ist erforderlich fuer navigate_to_client' };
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
                if (!tab) return { success: false, error: 'Tab ist erforderlich fuer navigate_tab' };
                panelControl = { type: 'navigate_tab', tab };
                break;
              case 'highlight_item':
                if (!itemId || !itemType) return { success: false, error: 'itemId und itemType sind erforderlich fuer highlight_item' };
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
                  : 'Panel zeigt Uebersicht',
            };
          },
        },
      },
      onFinish: async ({ text }) => {
        if (text && (hasClientContext || hasSessionContext)) {
          saveMessage({
            client_id: hasClientContext ? clientId : undefined,
            session_id: hasSessionContext ? sessionId : undefined,
            role: 'assistant',
            content: text,
            agent_identity: 'coordinator',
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
