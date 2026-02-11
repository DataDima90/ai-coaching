import { supabase } from './supabase';
import { ExtractionResult } from '@/types/insights';
import { UseCase, EvaluatedUseCase, RankingResult } from '@/types/pipeline';

export interface PipelineRecord {
  id: string;
  transcript: string;
  status: 'running' | 'completed' | 'failed';
  extraction: ExtractionResult | null;
  use_cases: UseCase[] | null;
  evaluated_use_cases: EvaluatedUseCase[] | null;
  ranking: RankingResult | null;
  error: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface PipelineSummary {
  id: string;
  status: string;
  transcriptPreview: string;
  createdAt: string;
  stagesCompleted: number;
}

export async function createPipeline(transcript: string): Promise<string> {
  const { data, error } = await supabase
    .from('pipelines')
    .insert({ transcript, status: 'running' })
    .select('id')
    .single();

  if (error) throw new Error(`Failed to create pipeline: ${error.message}`);
  return data.id;
}

type StageColumn = 'extraction' | 'use_cases' | 'evaluated_use_cases' | 'ranking';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function updatePipelineStage(
  id: string,
  stage: StageColumn,
  data: ExtractionResult | UseCase[] | EvaluatedUseCase[] | RankingResult | any
): Promise<void> {
  const { error } = await supabase
    .from('pipelines')
    .update({ [stage]: data, updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) throw new Error(`Failed to update pipeline stage ${stage}: ${error.message}`);
}

export async function updatePipelineStatus(
  id: string,
  status: 'running' | 'completed' | 'failed',
  errorMessage?: string
): Promise<void> {
  const update: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };

  if (status === 'completed') {
    update.completed_at = new Date().toISOString();
  }
  if (errorMessage) {
    update.error = errorMessage;
  }

  const { error } = await supabase
    .from('pipelines')
    .update(update)
    .eq('id', id);

  if (error) throw new Error(`Failed to update pipeline status: ${error.message}`);
}

export async function loadPipeline(id: string): Promise<PipelineRecord> {
  const { data, error } = await supabase
    .from('pipelines')
    .select('*')
    .eq('id', id)
    .single();

  if (error) throw new Error(`Failed to load pipeline: ${error.message}`);
  return data as PipelineRecord;
}

export async function listPipelines(): Promise<PipelineSummary[]> {
  const { data, error } = await supabase
    .from('pipelines')
    .select('id, status, transcript, extraction, use_cases, evaluated_use_cases, ranking, created_at')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw new Error(`Failed to list pipelines: ${error.message}`);

  return (data ?? []).map((row) => {
    let stagesCompleted = 0;
    if (row.extraction) stagesCompleted++;
    if (row.use_cases) stagesCompleted++;
    if (row.evaluated_use_cases) stagesCompleted++;
    if (row.ranking) stagesCompleted++;

    return {
      id: row.id,
      status: row.status,
      transcriptPreview: row.transcript.slice(0, 120) + (row.transcript.length > 120 ? '...' : ''),
      createdAt: row.created_at,
      stagesCompleted,
    };
  });
}

export async function deletePipeline(id: string): Promise<void> {
  const { error } = await supabase
    .from('pipelines')
    .delete()
    .eq('id', id);

  if (error) throw new Error(`Failed to delete pipeline: ${error.message}`);
}

/**
 * Invalidates downstream stages when a stage is refined.
 * Sets downstream stage columns to null so they re-run.
 */
export async function invalidateDownstreamStages(
  id: string,
  fromStage: 'extraction' | 'generation' | 'evaluation' | 'ranking'
): Promise<void> {
  const stageOrder = ['extraction', 'generation', 'evaluation', 'ranking'];
  const stageColumns: Record<string, StageColumn> = {
    extraction: 'extraction',
    generation: 'use_cases',
    evaluation: 'evaluated_use_cases',
    ranking: 'ranking',
  };

  const fromIndex = stageOrder.indexOf(fromStage);
  const update: Record<string, null> = {};

  // Invalidate everything AFTER the refined stage
  for (let i = fromIndex + 1; i < stageOrder.length; i++) {
    update[stageColumns[stageOrder[i]]] = null;
  }

  if (Object.keys(update).length === 0) return;

  const { error } = await supabase
    .from('pipelines')
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq('id', id);

  if (error) throw new Error(`Failed to invalidate downstream stages: ${error.message}`);
}
