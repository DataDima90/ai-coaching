import type { AgentId } from '@/types/agent';
import type { SequenceState, SequenceResult, ExecutionContext } from '@/types/agent-registry';
import { getAgent } from './agent-registry';
import { getSequence } from './sequences';

/**
 * Executes an agent sequence: loops through agents in order, passing cumulative state.
 * Each agent reads from SequenceState and writes its results back.
 * DB persistence happens inside each agent's execute() function.
 *
 * On failure: stops immediately, returns partial result. Already-saved DB data is preserved.
 */
export async function runSequence(
  sequenceId: string,
  initialState: SequenceState,
  context: ExecutionContext
): Promise<SequenceResult> {
  const sequence = getSequence(sequenceId);
  if (!sequence) {
    return {
      success: false,
      sequenceId,
      completedAgents: [],
      state: initialState,
      summary: '',
      totalDurationMs: 0,
      error: `Unknown sequence: ${sequenceId}`,
    };
  }

  const state = { ...initialState };
  const completedAgents: AgentId[] = [];
  const startTime = Date.now();

  for (const agentId of sequence.agents) {
    const agent = getAgent(agentId);

    // Notify callback (for UI progress updates if wired up)
    context.onStageStart?.(agentId);

    console.log(`[Sequence ${sequenceId}] Starting ${agent.profile.name} (${agentId})`);

    // Execute agent
    const result = await agent.execute(state, context);

    console.log(
      `[Sequence ${sequenceId}] ${agent.profile.name} ${result.success ? 'completed' : 'failed'} in ${result.durationMs}ms`
    );

    if (!result.success) {
      return {
        success: false,
        sequenceId,
        completedAgents,
        failedAgent: agentId,
        state,
        summary: `Sequenz "${sequence.name}" fehlgeschlagen bei ${agent.profile.name}: ${result.error}`,
        totalDurationMs: Date.now() - startTime,
        error: result.error,
      };
    }

    completedAgents.push(agentId);
    context.onStageComplete?.(agentId, result);
  }

  // Build summary
  const agentNames = completedAgents.map((id) => getAgent(id).profile.name).join(' → ');
  const parts: string[] = [`Sequenz "${sequence.name}" erfolgreich: ${agentNames}`];

  if (state.extraction) {
    parts.push(
      `${state.extraction.painPoints.length} Pain Points, ` +
      `${state.extraction.processes.length} Prozesse, ` +
      `${state.extraction.opportunities.length} Chancen`
    );
  }
  if (state.useCases) {
    parts.push(`${state.useCases.length} Use Cases generiert`);
  }

  return {
    success: true,
    sequenceId,
    completedAgents,
    state,
    summary: parts.join('. '),
    totalDurationMs: Date.now() - startTime,
  };
}
