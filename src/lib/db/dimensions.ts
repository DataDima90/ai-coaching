import { supabase } from './supabase';
import { DimensionAnswer, DimensionKey, ConfidenceLevel } from '@/types/dimensions';

export async function loadDimensionAnswers(clientId: string): Promise<DimensionAnswer[]> {
  const { data, error } = await supabase
    .from('client_dimension_answers')
    .select('*')
    .eq('client_id', clientId)
    .order('dimension')
    .order('question_key');

  if (error) throw new Error(`Failed to load dimension answers: ${error.message}`);
  return (data as DimensionAnswer[]) ?? [];
}

export async function upsertDimensionAnswer(
  clientId: string,
  dimension: DimensionKey,
  questionKey: string,
  answer: string | null,
  confidence: ConfidenceLevel | null,
  sourceId?: string | null,
  updatedBy?: string
): Promise<DimensionAnswer> {
  const { data, error } = await supabase
    .from('client_dimension_answers')
    .upsert(
      {
        client_id: clientId,
        dimension,
        question_key: questionKey,
        answer,
        confidence,
        source_id: sourceId ?? null,
        updated_by: updatedBy ?? 'berater',
      },
      { onConflict: 'client_id,dimension,question_key' }
    )
    .select('*')
    .single();

  if (error) throw new Error(`Failed to upsert dimension answer: ${error.message}`);
  return data as DimensionAnswer;
}
