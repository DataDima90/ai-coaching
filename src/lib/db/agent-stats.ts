import { supabase } from './supabase';
import type {
  AgentStats,
  AgentActivityEntry,
  AgentProjectBreakdown,
  PaginatedResult,
} from '@/types/agent-profile';
import type { AgentId } from '@/types/agent';

// ── Global Stats (for overview page) ───────────────────────

export async function getAgentStats(): Promise<AgentStats[]> {
  const { data, error } = await supabase.rpc('get_agent_stats');
  if (error) throw new Error(`Failed to load agent stats: ${error.message}`);

  return ((data as Record<string, unknown>[]) ?? []).map((row) => ({
    agentId: row.agent_id as AgentId,
    totalPipelines: Number(row.total_pipelines) || 0,
    totalCompletions: Number(row.total_completions) || 0,
    avgDurationMs: row.avg_duration_ms != null ? Number(row.avg_duration_ms) : null,
    lastActivity: row.last_activity as string | null,
  }));
}

// ── Single Agent Activity (paginated, for detail page) ─────

export async function getAgentActivity(
  agentId: AgentId,
  options: {
    page?: number;
    pageSize?: number;
    clientId?: string;
    beraterName?: string;
  } = {}
): Promise<PaginatedResult<AgentActivityEntry>> {
  const { page = 1, pageSize = 20, clientId, beraterName } = options;
  const offset = (page - 1) * pageSize;

  let query = supabase
    .from('agent_activity_view')
    .select('*', { count: 'exact' })
    .eq('agent', agentId)
    .in('type', ['decision', 'tool_call', 'tool_result', 'checkpoint', 'error'])
    .order('timestamp', { ascending: false })
    .range(offset, offset + pageSize - 1);

  if (clientId) query = query.eq('client_id', clientId);
  if (beraterName) query = query.eq('berater_name', beraterName);

  const { data, error, count } = await query;
  if (error) throw new Error(`Failed to load agent activity: ${error.message}`);

  const entries: AgentActivityEntry[] = ((data as Record<string, unknown>[]) ?? []).map((row) => ({
    id: row.id as string,
    timestamp: row.timestamp as string,
    agent: row.agent as AgentId,
    type: row.type as string,
    content: row.content as string,
    durationMs: row.duration_ms != null ? Number(row.duration_ms) : undefined,
    clientId: (row.client_id as string) ?? undefined,
    clientName: (row.client_name as string) ?? undefined,
    beraterName: (row.berater_name as string) ?? undefined,
    pipelineId: (row.pipeline_id as string) ?? undefined,
  }));

  return {
    data: entries,
    total: count ?? 0,
    page,
    pageSize,
    hasMore: offset + pageSize < (count ?? 0),
  };
}

// ── Per-Project Breakdown (for detail page) ────────────────

export async function getAgentProjectBreakdown(
  agentId: AgentId
): Promise<AgentProjectBreakdown[]> {
  const { data, error } = await supabase.rpc('get_agent_project_breakdown', {
    p_agent_id: agentId,
  });
  if (error) throw new Error(`Failed to load project breakdown: ${error.message}`);

  return ((data as Record<string, unknown>[]) ?? []).map((row) => ({
    clientId: row.client_id as string,
    clientName: row.client_name as string,
    actionCount: Number(row.action_count) || 0,
    firstActivity: row.first_activity as string,
    lastActivity: row.last_activity as string,
    avgDurationMs: row.avg_duration_ms != null ? Number(row.avg_duration_ms) : null,
  }));
}

// ── Recent Global Activity (for overview feed) ─────────────

export async function getRecentActivity(
  limit: number = 20
): Promise<AgentActivityEntry[]> {
  const { data, error } = await supabase
    .from('agent_activity_view')
    .select('*')
    .in('type', ['tool_call', 'tool_result', 'checkpoint'])
    .order('timestamp', { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to load recent activity: ${error.message}`);

  return ((data as Record<string, unknown>[]) ?? []).map((row) => ({
    id: row.id as string,
    timestamp: row.timestamp as string,
    agent: row.agent as AgentId,
    type: row.type as string,
    content: row.content as string,
    durationMs: row.duration_ms != null ? Number(row.duration_ms) : undefined,
    clientId: (row.client_id as string) ?? undefined,
    clientName: (row.client_name as string) ?? undefined,
    beraterName: (row.berater_name as string) ?? undefined,
    pipelineId: (row.pipeline_id as string) ?? undefined,
  }));
}
