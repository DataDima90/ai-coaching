import { supabase } from './supabase';
import { PipelineResults } from '@/types/pipeline-results';

export async function savePipelineResults(
  clientId: string,
  data: Partial<Pick<PipelineResults, 'extraction' | 'use_cases' | 'evaluated_use_cases' | 'ranking'>>
): Promise<PipelineResults> {
  // Build the upsert object with only the provided fields
  const row: Record<string, unknown> = {
    client_id: clientId,
    updated_at: new Date().toISOString(),
  };

  if (data.extraction !== undefined) row.extraction = data.extraction;
  if (data.use_cases !== undefined) row.use_cases = data.use_cases;
  if (data.evaluated_use_cases !== undefined) row.evaluated_use_cases = data.evaluated_use_cases;
  if (data.ranking !== undefined) row.ranking = data.ranking;

  const { data: result, error } = await supabase
    .from('pipeline_results')
    .upsert(row, { onConflict: 'client_id' })
    .select('*')
    .single();

  if (error) throw new Error(`Failed to save pipeline results: ${error.message}`);
  return result as PipelineResults;
}

export async function loadPipelineResults(clientId: string): Promise<PipelineResults | null> {
  const { data, error } = await supabase
    .from('pipeline_results')
    .select('*')
    .eq('client_id', clientId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load pipeline results: ${error.message}`);
  return data as PipelineResults | null;
}
