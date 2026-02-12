import { streamText, convertToModelMessages, stepCountIs } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { CONVERSATIONAL_SYSTEM_PROMPT } from '@/lib/agents/conversational-coordinator';
import { saveMessage } from '@/lib/db/messages';
import { runExtraction } from '@/lib/stages/extract';
import { generateUseCases } from '@/lib/stages/generate';
import { evaluateUseCases } from '@/lib/stages/evaluate';
import { rankUseCases } from '@/lib/stages/rank';
import { savePipelineResults, loadPipelineResults } from '@/lib/db/pipeline-results';
import { EvaluatedUseCase, RankedUseCase } from '@/types/pipeline';
// Note: loadPipelineResults is still used by pipeline tools (generate, evaluate, rank)
import { CLAUDE_MODEL } from '@/lib/claude';
import {
  queryClientStatus,
  queryPainPoints,
  queryUseCases,
  getDashboardOverview,
  queryProcesses,
  queryOpportunities,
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

    // System prompt is now query-tool-based — no more data injection
    const systemPrompt = CONVERSATIONAL_SYSTEM_PROMPT;

    // Convert UIMessage[] (from TextStreamChatTransport) to ModelMessage[] (for streamText)
    const modelMessages = await convertToModelMessages(messages);

    const result = streamText({
      model: anthropic(CLAUDE_MODEL),
      system: systemPrompt,
      messages: modelMessages,
      stopWhen: stepCountIs(5), // Allow tool calls and follow-up responses (up to 5 steps)
      tools: {
        extract_insights: {
          description: 'Analyzes a NEW interview transcript and extracts structured insights. ONLY use when the user shares a new transcript (long text >200 words). Do NOT use to look up existing results — those are already in your system context.',
          inputSchema: z.object({
            transcript: z.string().describe('The full interview transcript text to analyze'),
          }),
          execute: async ({ transcript }: { transcript: string }) => {
            try {
              const extraction = await runExtraction(transcript);
              await savePipelineResults(clientId, { extraction });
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
          }),
          execute: async () => {
            try {
              const results = await loadPipelineResults(clientId);
              if (!results?.extraction) {
                return { success: false, error: 'No extraction results found. Run extract_insights first.' };
              }
              const genResult = await generateUseCases(results.extraction);
              if (!genResult.success || !genResult.data) {
                return { success: false, error: genResult.errors?.join(', ') || 'Generation failed' };
              }
              await savePipelineResults(clientId, { use_cases: genResult.data });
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
          }),
          execute: async () => {
            try {
              const results = await loadPipelineResults(clientId);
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
              await savePipelineResults(clientId, { evaluated_use_cases: evaluatedUseCases });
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
          }),
          execute: async () => {
            try {
              const results = await loadPipelineResults(clientId);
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
              await savePipelineResults(clientId, { ranking });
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
          description: 'Steuert das Results Panel im UI — wechselt Tabs oder hebt Elemente hervor. Nutze dieses Tool wenn der Nutzer bestimmte Daten sehen moechte (z.B. "Zeig mir die Use Cases", "Geh zu den Erkenntnissen").',
          inputSchema: z.object({
            action: z.enum(['navigate_tab', 'highlight_item', 'show_overview']).describe('Die auszufuehrende Aktion'),
            tab: z.enum(['uebersicht', 'erkenntnisse', 'anwendungsfaelle', 'loesungen', 'roadmap', 'artefakte', 'quellen']).optional().describe('Ziel-Tab fuer navigate_tab'),
            itemId: z.string().optional().describe('ID des Elements fuer highlight_item'),
            itemType: z.enum(['painpoint', 'process', 'opportunity', 'usecase', 'theme', 'source']).optional().describe('Typ des Elements fuer highlight_item'),
          }),
          execute: async ({ action, tab, itemId, itemType }) => {
            // Build the panel control event
            let panelControl: Record<string, unknown>;

            switch (action) {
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

        // =================================================================
        // Query Tools — for autonomous data access
        // =================================================================

        query_client_status: {
          description: 'Ruft den Pipeline-Status fuer diesen Client ab. Liefert Zusammenfassung und Counts (Pain Points, Use Cases, Evaluations, Rankings). IMMER ZUERST aufrufen wenn der Nutzer nach Daten fragt.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum der Status abgefragt wird'),
          }),
          execute: async () => {
            return await queryClientStatus(clientId);
          },
        },

        query_pain_points: {
          description: 'Ruft Pain Points fuer diesen Client ab. Optional filterbar nach Severity (high/medium/low) oder Limit.',
          inputSchema: z.object({
            severity: z.enum(['high', 'medium', 'low']).optional().describe('Filter nach Schweregrad'),
            limit: z.number().optional().describe('Maximale Anzahl Ergebnisse'),
          }),
          execute: async ({ severity, limit }: { severity?: 'high' | 'medium' | 'low'; limit?: number }) => {
            return await queryPainPoints(clientId, { severity, limit });
          },
        },

        query_processes: {
          description: 'Ruft identifizierte Prozesse fuer diesen Client ab. Zeigt Prozessschritte und Ineffizienzen.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum Prozesse abgefragt werden'),
          }),
          execute: async () => {
            return await queryProcesses(clientId);
          },
        },

        query_opportunities: {
          description: 'Ruft identifizierte Opportunities fuer diesen Client ab.',
          inputSchema: z.object({
            reason: z.string().describe('Kurze Begruendung warum Opportunities abgefragt werden'),
          }),
          execute: async () => {
            return await queryOpportunities(clientId);
          },
        },

        query_use_cases: {
          description: 'Ruft Use Cases fuer diesen Client ab, inkl. Evaluations und Rankings wenn vorhanden. Filterbar nach Top-5, Mindest-Feasibility oder Mindest-Business-Impact.',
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
          description: 'Ruft Uebersicht aller Clients ab (fuer Dashboard-Modus). Zeigt Pipeline-Status pro Client.',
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
