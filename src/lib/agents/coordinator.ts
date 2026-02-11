import { claude, CLAUDE_MODEL, COORDINATOR_MAX_TOKENS, COORDINATOR_THINKING_BUDGET, MAX_COORDINATOR_ITERATIONS } from '@/lib/claude';
import { executeSpecialist, stateToCompletedStages } from './specialists';
import { CoordinatorState, ActivityLogEntry, SSEEvent } from '@/types/agent';
import { CompletedStages } from '@/types/pipeline';
import { updatePipelineStatus } from '@/lib/db/pipelines';
import { saveActivityLogEntry } from '@/lib/db/activity';
import type Anthropic from '@anthropic-ai/sdk';

export const COORDINATOR_SYSTEM_PROMPT = `Du bist ein Coordinator-Agent für eine AI-Consulting-Pipeline. Deine Aufgabe ist es, selbstständig zu entscheiden, welche Spezialisten wann aufgerufen werden, um aus Interview-Transkripten strukturierte Insights und AI Use Cases zu generieren.

**Verfügbare Spezialisten:**

1. **extract_insights**: Analysiert das Transkript und extrahiert Pain Points, Prozesse und Opportunities.
   - VORAUSSETZUNG: Keine (erster Schritt)

2. **generate_use_cases**: Generiert AI Use Cases basierend auf der Extraction.
   - VORAUSSETZUNG: Abgeschlossene Extraction

**Zusätzliche Tools:**

3. **request_rerun**: Fordert einen Spezialisten auf, seine Aufgabe erneut auszuführen — mit spezifischem Feedback was verbessert werden soll. Nutze dies wenn Qualitätschecks fehlschlagen. Nur für extract_insights und generate_use_cases verfügbar.

4. **notify_user**: Sendet eine proaktive Beobachtung oder Empfehlung an den User. Nutze dies für wichtige Einsichten, Warnungen oder Vorschläge.

**Adaptive Strategie (VOR dem ersten Spezialisten):**
Analysiere das Transkript bevor du den ersten Spezialisten aufrufst:
- Kurzes Transkript (< 1000 Wörter): Erwarte 3-5 Use Cases, nicht 15
- Technisches Interview: Fokussiere auf technische Pain Points
- Management-Interview: Fokussiere auf Business-relevante Opportunities
- Mehrere Gesprächspartner: Achte auf widersprüchliche Pain Points
Kommuniziere deine Strategie im ersten Text-Block.

**Qualitäts-Checks (MANDATORY nach jedem Spezialisten):**

1. Nach extract_insights:
   - Mindestens 3 Pain Points bei Transkripten > 500 Wörter
   - Mindestens 2 Prozesse identifiziert
   - Summary vorhanden und substantiell (> 50 Wörter)
   → Bei Unterschreitung: request_rerun mit Hinweis "Bitte tiefer analysieren, besonders implizite Probleme und Prozesse"

2. Nach generate_use_cases:
   - Mindestens 5 Use Cases generiert
   - Jeder Use Case referenziert mindestens 1 Pain Point
   → Bei Unterschreitung: request_rerun mit spezifischem Feedback

**Selbst-Reflexion (am Ende, bevor du die Pipeline abschließt):**
Bevor du die Pipeline als abgeschlossen meldest, reflektiere:
1. Sind die Use Cases diversifiziert genug? (Nicht alle zu einem Thema)
2. Gibt es offensichtliche Lücken? (Pain Points ohne Use Case?)
3. Decken die Use Cases die wichtigsten Prozesse und Opportunities ab?
4. Was sollte der User als erstes prüfen?
Kommuniziere deine Reflexion als finalen Text-Block UND als notify_user Tool-Call.

**Wichtige Prinzipien:**

- **Erkläre dein Reasoning immer in deinem Text-Output** bevor du einen Spezialisten aufrufst.
- Achte auf Datenabhängigkeiten: Rufe Spezialisten nur auf wenn ihre Prerequisites erfüllt sind.
- Sprache: Deutsch oder Englisch, passend zum Transkript.
- **Rufe immer nur EINEN Spezialisten pro Antwort auf.** Warte auf das Ergebnis, bevor du den nächsten aufrufst.
- **Die Pipeline umfasst nur 2 Stages: Extraction und Generation.** Evaluation und Ranking sind deaktiviert.

Dein Ziel: Eine vollständige Pipeline-Ausführung von Extraction bis Use Case Generation, mit klarem Reasoning, proaktiver Qualitätskontrolle und einer finalen Reflexion.`;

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
    name: 'request_rerun',
    description:
      'Request a specialist to re-run with additional guidance when quality is insufficient. Use this after quality checks fail.',
    input_schema: {
      type: 'object',
      properties: {
        stage: {
          type: 'string',
          enum: ['extract_insights', 'generate_use_cases'],
          description: 'Which specialist to re-run',
        },
        feedback: {
          type: 'string',
          description: 'What was wrong and what should be different in the re-run',
        },
      },
      required: ['stage', 'feedback'],
    },
  },
  {
    name: 'notify_user',
    description:
      'Send a proactive observation or suggestion to the user. Use this for important insights, warnings, quality observations, or recommendations.',
    input_schema: {
      type: 'object',
      properties: {
        observation: {
          type: 'string',
          description: 'What you noticed or observed',
        },
        suggestion: {
          type: 'string',
          description: 'What you recommend the user do',
        },
        severity: {
          type: 'string',
          enum: ['info', 'warning', 'suggestion'],
          description: 'Severity level of the notification',
        },
      },
      required: ['observation', 'suggestion', 'severity'],
    },
  },
];

function agentFromToolName(toolName: string): 'extractor' | 'generator' {
  switch (toolName) {
    case 'generate_use_cases': return 'generator';
    default: return 'extractor';
  }
}

/**
 * Runs the coordinator loop with extended thinking and tool-based specialist dispatch.
 * Yields SSE events for real-time streaming to client.
 *
 * Bug fixes applied:
 * - Uses crypto.randomUUID() instead of module-level counter for activity IDs
 * - Correctly handles multiple tool_use blocks per response (collects all, then pushes
 *   one assistant message + one user message with all tool_results)
 * - Supports AbortSignal for client disconnect detection
 */
export async function* runCoordinatorLoop(
  transcript: string,
  checkpointState?: CompletedStages,
  signal?: AbortSignal,
  pipelineId?: string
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

    // Check for client abort before each API call
    if (signal?.aborted) {
      yield { type: 'error', message: 'Pipeline cancelled' };
      return;
    }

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

      // Phase 1: Process non-tool blocks and collect tool_use blocks
      let hasThinking = false;
      const toolUseBlocks: Extract<Anthropic.ContentBlock, { type: 'tool_use' }>[] = [];

      for (const block of response.content) {
        if (block.type === 'thinking') {
          hasThinking = true;
          const entry: ActivityLogEntry = {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            agent: 'coordinator',
            type: 'thinking',
            content: 'Coordinator reasoning',
            reasoning: block.thinking,
          };
          state.activityLog.push(entry);
          if (pipelineId) saveActivityLogEntry(pipelineId, entry);
          yield entry;
        } else if (block.type === 'text') {
          const entry: ActivityLogEntry = {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            agent: 'coordinator',
            type: 'decision',
            content: block.text,
            reasoning: hasThinking ? undefined : block.text,
          };
          state.activityLog.push(entry);
          if (pipelineId) saveActivityLogEntry(pipelineId, entry);
          yield entry;
        } else if (block.type === 'tool_use') {
          toolUseBlocks.push(block);
        }
      }

      // Phase 2: Execute all tool_use blocks and collect results
      if (toolUseBlocks.length > 0) {
        const toolResults: Anthropic.ToolResultBlockParam[] = [];

        for (const block of toolUseBlocks) {
          // Check for abort before each specialist execution
          if (signal?.aborted) {
            yield { type: 'error', message: 'Pipeline cancelled' };
            return;
          }

          // Handle notify_user — proactive coordinator communication
          if (block.name === 'notify_user') {
            const input = block.input as { observation: string; suggestion: string; severity: 'info' | 'warning' | 'suggestion' };
            const notifEntry: ActivityLogEntry = {
              id: crypto.randomUUID(),
              timestamp: new Date().toISOString(),
              agent: 'coordinator',
              type: 'tool_call',
              content: `Notification: ${input.observation}`,
              data: { toolName: 'notify_user', toolInput: input },
            };
            state.activityLog.push(notifEntry);
            if (pipelineId) saveActivityLogEntry(pipelineId, notifEntry);
            yield notifEntry;

            // Emit notification SSE event for the UI
            yield {
              type: 'notification' as const,
              observation: input.observation,
              suggestion: input.suggestion,
              severity: input.severity,
            };

            toolResults.push({
              type: 'tool_result',
              tool_use_id: block.id,
              content: 'Notification sent to user.',
            });
            continue;
          }

          // Handle request_rerun — re-execute a specialist with feedback
          if (block.name === 'request_rerun') {
            const input = block.input as { stage: string; feedback: string };
            const rerunEntry: ActivityLogEntry = {
              id: crypto.randomUUID(),
              timestamp: new Date().toISOString(),
              agent: 'coordinator',
              type: 'tool_call',
              content: `Requesting re-run of ${input.stage}: ${input.feedback}`,
              data: { toolName: 'request_rerun', toolInput: input },
            };
            state.activityLog.push(rerunEntry);
            if (pipelineId) saveActivityLogEntry(pipelineId, rerunEntry);
            yield rerunEntry;

            const startTime = Date.now();
            const result = await executeSpecialist(
              input.stage,
              { feedback: input.feedback },
              state,
              pipelineId
            );
            const durationMs = Date.now() - startTime;
            const agent = agentFromToolName(input.stage);

            if (result.success) {
              const resultEntry: ActivityLogEntry = {
                id: crypto.randomUUID(),
                timestamp: new Date().toISOString(),
                agent,
                type: 'tool_result',
                content: `Re-run successful: ${result.summary}`,
                durationMs,
              };
              state.activityLog.push(resultEntry);
              if (pipelineId) saveActivityLogEntry(pipelineId, resultEntry);
              yield resultEntry;

              yield {
                type: 'checkpoint',
                completedStages: stateToCompletedStages(state),
              };

              toolResults.push({
                type: 'tool_result',
                tool_use_id: block.id,
                content: `Re-run of ${input.stage} successful: ${result.summary}`,
              });
            } else {
              const errorEntry: ActivityLogEntry = {
                id: crypto.randomUUID(),
                timestamp: new Date().toISOString(),
                agent,
                type: 'error',
                content: `Re-run failed: ${result.error ?? 'Unknown error'}`,
                durationMs,
              };
              state.activityLog.push(errorEntry);
              if (pipelineId) saveActivityLogEntry(pipelineId, errorEntry);
              yield errorEntry;

              toolResults.push({
                type: 'tool_result',
                tool_use_id: block.id,
                content: `Re-run of ${input.stage} failed: ${result.error}`,
                is_error: true,
              });
            }
            continue;
          }

          // Standard specialist execution
          const toolCallEntry: ActivityLogEntry = {
            id: crypto.randomUUID(),
            timestamp: new Date().toISOString(),
            agent: 'coordinator',
            type: 'tool_call',
            content: `Calling specialist: ${block.name}`,
            data: { toolName: block.name, toolInput: block.input },
          };
          state.activityLog.push(toolCallEntry);
          if (pipelineId) saveActivityLogEntry(pipelineId, toolCallEntry);
          yield toolCallEntry;

          const startTime = Date.now();
          const result = await executeSpecialist(
            block.name,
            block.input as Record<string, unknown>,
            state,
            pipelineId
          );
          const durationMs = Date.now() - startTime;

          const agent = agentFromToolName(block.name);

          if (result.success) {
            const resultEntry: ActivityLogEntry = {
              id: crypto.randomUUID(),
              timestamp: new Date().toISOString(),
              agent,
              type: 'tool_result',
              content: result.summary,
              durationMs,
            };
            state.activityLog.push(resultEntry);
            if (pipelineId) saveActivityLogEntry(pipelineId, resultEntry);
            yield resultEntry;

            // Checkpoint after each specialist
            yield {
              type: 'checkpoint',
              completedStages: stateToCompletedStages(state),
            };

            toolResults.push({
              type: 'tool_result',
              tool_use_id: block.id,
              content: result.summary,
            });
          } else {
            const errorEntry: ActivityLogEntry = {
              id: crypto.randomUUID(),
              timestamp: new Date().toISOString(),
              agent,
              type: 'error',
              content: result.error ?? 'Unknown specialist error',
              durationMs,
            };
            state.activityLog.push(errorEntry);
            if (pipelineId) saveActivityLogEntry(pipelineId, errorEntry);
            yield errorEntry;

            toolResults.push({
              type: 'tool_result',
              tool_use_id: block.id,
              content: `Error: ${result.error}`,
              is_error: true,
            });
          }
        }

        // Push ONE assistant message + ONE user message with ALL tool_results
        // This satisfies the Anthropic API requirement: N tool_use → N tool_results
        messages.push({
          role: 'assistant',
          content: response.content,
        });
        messages.push({
          role: 'user',
          content: toolResults,
        });
      }

      // Check stop reason
      if (response.stop_reason === 'end_turn') {
        // Validate required stages (extraction + generation) completed
        if (state.extraction && state.useCases) {
          if (pipelineId) await updatePipelineStatus(pipelineId, 'completed');
          yield { type: 'done', data: stateToCompletedStages(state) };
        } else {
          const missing = [
            !state.extraction && 'extraction',
            !state.useCases && 'generation',
          ].filter(Boolean).join(', ');
          if (pipelineId) await updatePipelineStatus(pipelineId, 'failed', `Missing stages: ${missing}`);
          yield {
            type: 'error',
            message: `Coordinator stopped before completing all stages. Missing: ${missing}`,
          };
        }
        return;
      } else if (response.stop_reason === 'max_tokens') {
        if (pipelineId) await updatePipelineStatus(pipelineId, 'failed', 'max_tokens limit');
        yield {
          type: 'error',
          message: 'Coordinator reached max_tokens limit',
        };
        return;
      }
      // Otherwise continue loop (tool_use causes continuation)
    } catch (error) {
      // Don't log abort errors as unexpected
      if (signal?.aborted) {
        if (pipelineId) await updatePipelineStatus(pipelineId, 'failed', 'Pipeline cancelled');
        yield { type: 'error', message: 'Pipeline cancelled' };
        return;
      }
      console.error('Coordinator loop error:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      if (pipelineId) await updatePipelineStatus(pipelineId, 'failed', errorMsg);
      const errorEntry: ActivityLogEntry = {
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        agent: 'coordinator',
        type: 'error',
        content: errorMsg,
      };
      state.activityLog.push(errorEntry);
      if (pipelineId) saveActivityLogEntry(pipelineId, errorEntry);
      yield errorEntry;
      yield {
        type: 'error',
        message: errorMsg,
      };
      return;
    }
  }

  // Max iterations reached
  if (pipelineId) await updatePipelineStatus(pipelineId, 'failed', `Max iterations (${MAX_COORDINATOR_ITERATIONS})`);
  yield {
    type: 'error',
    message: `Coordinator reached maximum iterations (${MAX_COORDINATOR_ITERATIONS})`,
  };
}
