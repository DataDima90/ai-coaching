/**
 * CRUD operations for extraction-related normalized tables
 * Tables: extractions, pain_points, processes, opportunities
 */

import { supabase } from '../supabase';
import {
  ExtractionRow,
  PainPointRow,
  ProcessRow,
  OpportunityRow,
  SaveExtractionInput,
} from '@/types/normalized';

/**
 * Save extraction data to normalized tables
 * Creates/updates extraction row and related pain_points, processes, opportunities
 */
export async function saveExtraction(input: SaveExtractionInput): Promise<string> {
  const { clientId, summary, painPoints, processes, opportunities } = input;

  // 1. Upsert extraction record (returns existing or creates new)
  const { data: extraction, error: extractionError } = await supabase
    .from('extractions')
    .upsert(
      { client_id: clientId, summary, updated_at: new Date().toISOString() },
      { onConflict: 'client_id' }
    )
    .select('id')
    .single();

  if (extractionError) {
    throw new Error(`Failed to save extraction: ${extractionError.message}`);
  }

  const extractionId = extraction.id;

  // 2. Delete existing child records (we'll re-insert them)
  await Promise.all([
    supabase.from('pain_points').delete().eq('extraction_id', extractionId),
    supabase.from('processes').delete().eq('extraction_id', extractionId),
    supabase.from('opportunities').delete().eq('extraction_id', extractionId),
  ]);

  // 3. Insert pain points
  if (painPoints.length > 0) {
    const painPointRows = painPoints.map((pp, index) => ({
      extraction_id: extractionId,
      title: pp.title,
      description: pp.description,
      severity: pp.severity,
      quote: pp.quote || null,
      sort_order: index,
    }));

    const { error: ppError } = await supabase.from('pain_points').insert(painPointRows);
    if (ppError) {
      console.error('Failed to save pain points:', ppError);
    }
  }

  // 4. Insert processes
  if (processes.length > 0) {
    const processRows = processes.map((proc, index) => ({
      extraction_id: extractionId,
      name: proc.name,
      description: proc.description,
      steps: proc.steps,
      inefficiencies: proc.inefficiencies,
      sort_order: index,
    }));

    const { error: procError } = await supabase.from('processes').insert(processRows);
    if (procError) {
      console.error('Failed to save processes:', procError);
    }
  }

  // 5. Insert opportunities
  if (opportunities.length > 0) {
    const opportunityRows = opportunities.map((opp, index) => ({
      extraction_id: extractionId,
      title: opp.title,
      description: opp.description,
      impact: opp.impact,
      related_pain_points: opp.relatedPainPoints,
      sort_order: index,
    }));

    const { error: oppError } = await supabase.from('opportunities').insert(opportunityRows);
    if (oppError) {
      console.error('Failed to save opportunities:', oppError);
    }
  }

  return extractionId;
}

/**
 * Load extraction ID for a client (used to check if extraction exists)
 */
export async function loadExtractionId(clientId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from('extractions')
    .select('id')
    .eq('client_id', clientId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load extraction: ${error.message}`);
  }

  return data?.id || null;
}

/**
 * Load full extraction with all related data
 */
export async function loadFullExtraction(clientId: string): Promise<{
  extraction: ExtractionRow;
  painPoints: PainPointRow[];
  processes: ProcessRow[];
  opportunities: OpportunityRow[];
} | null> {
  // First get the extraction
  const { data: extraction, error: extractionError } = await supabase
    .from('extractions')
    .select('*')
    .eq('client_id', clientId)
    .maybeSingle();

  if (extractionError) {
    throw new Error(`Failed to load extraction: ${extractionError.message}`);
  }

  if (!extraction) {
    return null;
  }

  // Load related data in parallel
  const [painPointsResult, processesResult, opportunitiesResult] = await Promise.all([
    supabase
      .from('pain_points')
      .select('*')
      .eq('extraction_id', extraction.id)
      .order('sort_order'),
    supabase
      .from('processes')
      .select('*')
      .eq('extraction_id', extraction.id)
      .order('sort_order'),
    supabase
      .from('opportunities')
      .select('*')
      .eq('extraction_id', extraction.id)
      .order('sort_order'),
  ]);

  return {
    extraction: extraction as ExtractionRow,
    painPoints: (painPointsResult.data || []) as PainPointRow[],
    processes: (processesResult.data || []) as ProcessRow[],
    opportunities: (opportunitiesResult.data || []) as OpportunityRow[],
  };
}

/**
 * Load pain points for a client with optional filters
 */
export async function loadPainPoints(
  clientId: string,
  filters?: { severity?: 'high' | 'medium' | 'low'; limit?: number }
): Promise<PainPointRow[]> {
  // First get extraction ID
  const extractionId = await loadExtractionId(clientId);
  if (!extractionId) {
    return [];
  }

  let query = supabase
    .from('pain_points')
    .select('*')
    .eq('extraction_id', extractionId)
    .order('sort_order');

  if (filters?.severity) {
    query = query.eq('severity', filters.severity);
  }

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to load pain points: ${error.message}`);
  }

  return (data || []) as PainPointRow[];
}

/**
 * Load processes for a client
 */
export async function loadProcesses(clientId: string): Promise<ProcessRow[]> {
  const extractionId = await loadExtractionId(clientId);
  if (!extractionId) {
    return [];
  }

  const { data, error } = await supabase
    .from('processes')
    .select('*')
    .eq('extraction_id', extractionId)
    .order('sort_order');

  if (error) {
    throw new Error(`Failed to load processes: ${error.message}`);
  }

  return (data || []) as ProcessRow[];
}

/**
 * Load opportunities for a client
 */
export async function loadOpportunities(clientId: string): Promise<OpportunityRow[]> {
  const extractionId = await loadExtractionId(clientId);
  if (!extractionId) {
    return [];
  }

  const { data, error } = await supabase
    .from('opportunities')
    .select('*')
    .eq('extraction_id', extractionId)
    .order('sort_order');

  if (error) {
    throw new Error(`Failed to load opportunities: ${error.message}`);
  }

  return (data || []) as OpportunityRow[];
}
