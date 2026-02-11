import { supabase } from './supabase';
import { ActivityLogEntry } from '@/types/agent';

export async function saveActivityLogEntry(
  pipelineId: string,
  entry: ActivityLogEntry
): Promise<void> {
  const { error } = await supabase
    .from('activity_log')
    .insert({
      id: entry.id,
      pipeline_id: pipelineId,
      timestamp: entry.timestamp,
      agent: entry.agent,
      type: entry.type,
      content: entry.content,
      reasoning: entry.reasoning ?? null,
      data: entry.data ?? null,
      duration_ms: entry.durationMs ?? null,
    });

  if (error) {
    // Log but don't throw — activity logging shouldn't break the pipeline
    console.error('Failed to save activity log entry:', error.message);
  }
}

export async function loadActivityLog(
  pipelineId: string
): Promise<ActivityLogEntry[]> {
  const { data, error } = await supabase
    .from('activity_log')
    .select('*')
    .eq('pipeline_id', pipelineId)
    .order('timestamp', { ascending: true });

  if (error) throw new Error(`Failed to load activity log: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id,
    timestamp: row.timestamp,
    agent: row.agent,
    type: row.type,
    content: row.content,
    reasoning: row.reasoning ?? undefined,
    data: row.data ?? undefined,
    durationMs: row.duration_ms ?? undefined,
  }));
}
