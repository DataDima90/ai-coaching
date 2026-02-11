import { claude, CLAUDE_MODEL, COORDINATOR_MAX_TOKENS, COORDINATOR_THINKING_BUDGET, MAX_COORDINATOR_ITERATIONS } from '@/lib/claude';
import { executeSpecialist, buildPipelineResult, stateToCompletedStages } from './specialists';
import { CoordinatorState, ActivityLogEntry, SSEEvent } from '@/types/agent';
import { CompletedStages } from '@/types/pipeline';
import type Anthropic from '@anthropic-ai/sdk';

export const COORDINATOR_SYSTEM_PROMPT = `Du bist ein Coordinator-Agent für eine AI-Consulting-Pipeline. Deine Aufgabe ist es, selbstständig zu entscheiden, welche Spezialisten wann aufgerufen werden, um aus Interview-Transkripten priorisierte AI Use Cases zu generieren.

**Verfügbare Spezialisten:**

1. **extract_insights**: Analysiert das Transkript und extrahiert Pain Points, Prozesse und Opportunities.
   - VORAUSSETZUNG: Keine (erster Schritt)

2. **generate_use_cases**: Generiert AI Use Cases basierend auf der Extraction.
   - VORAUSSETZUNG: Abgeschlossene Extraction

3. **evaluate_use_cases**: Bewertet Use Cases nach Feasibility, Business Impact und Technical Complexity.
   - VORAUSSETZUNG: Generierte Use Cases

4. **rank_use_cases**: Erstellt finale Rangliste der Use Cases nach Composite Score.
   - VORAUSSETZUNG: Evaluierte Use Cases

**Wichtige Prinzipien:**

- **Erkläre dein Reasoning immer in deinem Text-Output** bevor du einen Spezialisten aufrufst. Was ist der aktuelle Stand? Warum ist der nächste Schritt sinnvoll?
- Nach jedem Spezialisten-Ergebnis: Bewerte die Qualität der Ergebnisse. Sind genug Use Cases entstanden? Sind die Evaluationen aussagekräftig?
- Wenn ein Spezialist zu wenige oder qualitativ schlechte Ergebnisse liefert, überlege ob ein Re-Run sinnvoll wäre (aktuell nicht implementiert, aber dokumentiere die Überlegung).
- Achte auf Datenabhängigkeiten: Rufe Spezialisten nur auf wenn ihre Prerequisites erfüllt sind.
- Sprache: Deutsch oder Englisch, passend zum Transkript.

Dein Ziel: Eine vollständige Pipeline-Ausführung von Extraction bis Ranking, mit klarem Reasoning für jede Entscheidung.`;

export const coordinatorTools: Anthropic.Tool[] = [
  {
    name: 'extract_insights',
    description:
      'Analyzes the interview transcript and extracts structured insights (pain points, processes, opportunities). PREREQUISITE: None (first step).',
    input_schema: {
      type: 'object',
      properties: {
        transcript_preview: {
          type: 'string',
          description: 'First 200 characters of transcript for reference',
        },
      },
      required: ['transcript_preview'],
    },
  },
  {
    name: 'generate_use_cases',
    description:
      'Generates AI use cases based on extracted insights. PREREQUISITE: Completed extraction.',
    input_schema: {
      type: 'object',
      properties: {
        extraction_summary: {
          type: 'string',
          description: 'Summary of extraction results',
        },
      },
      required: ['extraction_summary'],
    },
  },
  {
    name: 'evaluate_use_cases',
    description:
      'Evaluates use cases on feasibility, business impact, and technical complexity. PREREQUISITE: Generated use cases.',
    input_schema: {
      type: 'object',
      properties: {
        use_case_count: {
          type: 'number',
          description: 'Number of use cases to evaluate',
        },
      },
      required: ['use_case_count'],
    },
  },
  {
    name: 'rank_use_cases',
    description:
      'Creates final ranking of use cases with composite scores. PREREQUISITE: Evaluated use cases.',
    input_schema: {
      type: 'object',
      properties: {
        evaluated_count: {
          type: 'number',
          description: 'Number of evaluated use cases to rank',
        },
      },
      required: ['evaluated_count'],
    },
  },
];

let activityIdCounter = 0;

function generateActivityId(): string {
  return `activity-${Date.now()}-${activityIdCounter++}`;
}

/**
 * Runs the coordinator loop with extended thinking and tool-based specialist dispatch.
 * Yields SSE events for real-time streaming to client.
 */
export async function* runCoordinatorLoop(
  transcript: string,
  checkpointState?: CompletedStages
): AsyncGenerator<SSEEvent> {
  // Initialize coordinator state
  const state: CoordinatorState = {
    transcript,
    extraction: checkpointState?.extraction,
    useCases: checkpointState?.useCases,
    evaluatedUseCases: checkpointState?.evaluatedUseCases,
    ranking: checkpointState?.ranking,
    activityLog: [],
  };

  // Build initial message with transcript and optional checkpoint info
  let initialContent = `Interview Transcript (${transcript.length} characters):\n\n${transcript}`;

  if (checkpointState) {
    const checkpointInfo: string[] = [];
    if (checkpointState.extraction)
      checkpointInfo.push(
        `Extraction already done: ${checkpointState.extraction.painPoints.length} pain points, ${checkpointState.extraction.processes.length} processes, ${checkpointState.extraction.opportunities.length} opportunities`
      );
    if (checkpointState.useCases)
      checkpointInfo.push(
        `Use cases already generated: ${checkpointState.useCases.length} use cases`
      );
    if (checkpointState.evaluatedUseCases)
      checkpointInfo.push(
        `Use cases already evaluated: ${checkpointState.evaluatedUseCases.length} evaluations`
      );
    if (checkpointState.ranking)
      checkpointInfo.push(
        `Ranking already done: ${checkpointState.ranking.rankedUseCases.length} ranked use cases`
      );

    if (checkpointInfo.length > 0) {
      initialContent += `\n\n**Checkpoint State:**\n${checkpointInfo.join('\n')}`;
    }
  }

  const messages: Anthropic.MessageParam[] = [
    {
      role: 'user',
      content: initialContent,
    },
  ];

  let iterations = 0;

  while (iterations < MAX_COORDINATOR_ITERATIONS) {
    iterations++;

    try {
      const response = await claude.messages.create({
        model: CLAUDE_MODEL,
        max_tokens: COORDINATOR_MAX_TOKENS,
        system: COORDINATOR_SYSTEM_PROMPT,
        messages,
        tools: coordinatorTools,
        tool_choice: { type: 'auto' },
        thinking: {
          type: 'enabled',
          budget_tokens: COORDINATOR_THINKING_BUDGET,
        },
      });

      // Process response content blocks
      let hasThinking = false;
      let hasText = false;
      let textContent = '';

      for (const block of response.content) {
        if (block.type === 'thinking') {
          hasThinking = true;
          const entry: ActivityLogEntry = {
            id: generateActivityId(),
            timestamp: new Date().toISOString(),
            agent: 'coordinator',
            type: 'thinking',
            content: 'Coordinator reasoning',
            reasoning: block.thinking,
          };
          state.activityLog.push(entry);
          yield entry;
        } else if (block.type === 'text') {
          hasText = true;
          textContent = block.text;
          const entry: ActivityLogEntry = {
            id: generateActivityId(),
            timestamp: new Date().toISOString(),
            agent: 'coordinator',
            type: 'decision',
            content: block.text,
            // Fallback: if thinking was empty/short, text is primary reasoning
            reasoning: hasThinking ? undefined : block.text,
          };
          state.activityLog.push(entry);
          yield entry;
        } else if (block.type === 'tool_use') {
          const toolCallEntry: ActivityLogEntry = {
            id: generateActivityId(),
            timestamp: new Date().toISOString(),
            agent: 'coordinator',
            type: 'tool_call',
            content: `Calling specialist: ${block.name}`,
            data: { toolName: block.name, toolInput: block.input },
          };
          state.activityLog.push(toolCallEntry);
          yield toolCallEntry;

          // Execute specialist
          const startTime = Date.now();
          const result = await executeSpecialist(
            block.name,
            block.input as Record<string, unknown>,
            state
          );
          const durationMs = Date.now() - startTime;

          // Determine agent from tool name
          let agent: 'extractor' | 'generator' | 'evaluator' | 'ranker' =
            'extractor';
          if (block.name === 'generate_use_cases') agent = 'generator';
          else if (block.name === 'evaluate_use_cases') agent = 'evaluator';
          else if (block.name === 'rank_use_cases') agent = 'ranker';

          if (result.success) {
            const resultEntry: ActivityLogEntry = {
              id: generateActivityId(),
              timestamp: new Date().toISOString(),
              agent,
              type: 'tool_result',
              content: result.summary,
              durationMs,
            };
            state.activityLog.push(resultEntry);
            yield resultEntry;

            // Checkpoint after each specialist
            yield {
              type: 'checkpoint',
              completedStages: stateToCompletedStages(state),
            };

            // Feed summary back to coordinator
            messages.push({
              role: 'assistant',
              content: response.content,
            });
            messages.push({
              role: 'user',
              content: [
                {
                  type: 'tool_result',
                  tool_use_id: block.id,
                  content: result.summary,
                },
              ],
            });
          } else {
            const errorEntry: ActivityLogEntry = {
              id: generateActivityId(),
              timestamp: new Date().toISOString(),
              agent,
              type: 'error',
              content: result.error ?? 'Unknown specialist error',
              durationMs,
            };
            state.activityLog.push(errorEntry);
            yield errorEntry;

            // Feed error back to coordinator
            messages.push({
              role: 'assistant',
              content: response.content,
            });
            messages.push({
              role: 'user',
              content: [
                {
                  type: 'tool_result',
                  tool_use_id: block.id,
                  content: `Error: ${result.error}`,
                  is_error: true,
                },
              ],
            });
          }
        }
      }

      // Check stop reason
      if (response.stop_reason === 'end_turn') {
        // Coordinator finished - build final result
        const pipelineResult = buildPipelineResult(state);
        yield {
          type: 'done',
          data: pipelineResult,
        };
        return;
      } else if (response.stop_reason === 'max_tokens') {
        yield {
          type: 'error',
          message: 'Coordinator reached max_tokens limit',
        };
        return;
      }
      // Otherwise continue loop (tool_use causes continuation)
    } catch (error) {
      console.error('Coordinator loop error:', error);
      const errorEntry: ActivityLogEntry = {
        id: generateActivityId(),
        timestamp: new Date().toISOString(),
        agent: 'coordinator',
        type: 'error',
        content: error instanceof Error ? error.message : 'Unknown error',
      };
      state.activityLog.push(errorEntry);
      yield errorEntry;
      yield {
        type: 'error',
        message: error instanceof Error ? error.message : 'Coordinator error',
      };
      return;
    }
  }

  // Max iterations reached
  yield {
    type: 'error',
    message: `Coordinator reached maximum iterations (${MAX_COORDINATOR_ITERATIONS})`,
  };
}
