import { supabase } from './supabase';
import type { AgentId } from '@/types/agent';

// ── Types ──

export type ActivityType = 'tool_call' | 'tool_result' | 'decision' | 'error';

export interface LogAgentActionParams {
  clientId: string | undefined;
  agent: AgentId;
  type: ActivityType;
  toolName?: string;
  content: string;
  data?: Record<string, unknown>;
  durationMs?: number;
}

// ── Log a single agent action ──

export async function logAgentAction(params: LogAgentActionParams): Promise<void> {
  const { clientId, agent, type, toolName, content, data, durationMs } = params;

  // Skip logging if no client context (e.g. dashboard-only queries)
  if (!clientId) return;

  const { error } = await supabase
    .from('activity_log')
    .insert({
      client_id: clientId,
      agent,
      type,
      tool_name: toolName ?? null,
      content,
      data: data ?? null,
      duration_ms: durationMs ?? null,
    });

  if (error) {
    // Log but don't throw — activity logging should never break the main flow
    console.error('[activity_log] Failed to save:', error.message);
  }
}

// ── Convenience: log tool_call + tool_result pair ──

export async function logToolExecution(params: {
  clientId: string | undefined;
  agent: AgentId;
  toolName: string;
  startContent: string;
  execute: () => Promise<{ success: boolean; summary?: string; error?: string; data?: Record<string, unknown> }>;
}): Promise<ReturnType<typeof params.execute>> {
  const { clientId, agent, toolName, startContent, execute } = params;

  // Log the tool_call
  await logAgentAction({
    clientId,
    agent,
    type: 'tool_call',
    toolName,
    content: startContent,
  });

  const startTime = Date.now();

  try {
    const result = await execute();
    const durationMs = Date.now() - startTime;

    // Log the result
    await logAgentAction({
      clientId,
      agent,
      type: result.success ? 'tool_result' : 'error',
      toolName,
      content: result.success
        ? (result.summary ?? `${toolName} completed`)
        : (result.error ?? `${toolName} failed`),
      data: result.data,
      durationMs,
    });

    return result;
  } catch (error) {
    const durationMs = Date.now() - startTime;

    await logAgentAction({
      clientId,
      agent,
      type: 'error',
      toolName,
      content: error instanceof Error ? error.message : 'Unknown error',
      durationMs,
    });

    throw error;
  }
}
