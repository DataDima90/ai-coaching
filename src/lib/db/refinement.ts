import { supabase } from './supabase';

export interface RefinementMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export type RefinementStage = 'extraction' | 'generation';

export async function saveRefinementMessage(
  pipelineId: string,
  stage: RefinementStage,
  role: 'user' | 'assistant',
  content: string
): Promise<void> {
  const { error } = await supabase
    .from('refinement_messages')
    .insert({
      pipeline_id: pipelineId,
      stage,
      role,
      content,
    });

  if (error) throw new Error(`Failed to save refinement message: ${error.message}`);
}

export async function loadRefinementHistory(
  pipelineId: string,
  stage: RefinementStage
): Promise<RefinementMessage[]> {
  const { data, error } = await supabase
    .from('refinement_messages')
    .select('*')
    .eq('pipeline_id', pipelineId)
    .eq('stage', stage)
    .order('created_at', { ascending: true });

  if (error) throw new Error(`Failed to load refinement history: ${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.created_at,
  }));
}
