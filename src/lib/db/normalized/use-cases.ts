/**
 * CRUD operations for use case-related normalized tables
 * Tables: client_use_cases, use_case_evaluations, use_case_rankings, client_rankings
 */

import { supabase } from '../supabase';
import {
  ClientUseCaseRow,
  UseCaseWithDetails,
  SaveUseCasesInput,
  SaveEvaluationsInput,
  SaveRankingsInput,
  UseCaseFilters,
} from '@/types/normalized';

/**
 * Save use cases to normalized table
 * Upserts based on (client_id, use_case_id) unique constraint
 */
export async function saveUseCases(input: SaveUseCasesInput): Promise<string[]> {
  const { clientId, useCases } = input;

  // Delete existing use cases for this client (cascade will delete evaluations/rankings)
  await supabase.from('client_use_cases').delete().eq('client_id', clientId);

  if (useCases.length === 0) {
    return [];
  }

  const rows = useCases.map((uc, index) => ({
    client_id: clientId,
    use_case_id: uc.useCaseId,
    title: uc.title,
    description: uc.description,
    problem_statement: uc.problemStatement,
    ai_approach: uc.aiApproach,
    expected_benefit: uc.expectedBenefit,
    source_pain_points: uc.sourcePainPoints,
    source_processes: uc.sourceProcesses,
    source_opportunities: uc.sourceOpportunities,
    sort_order: index,
  }));

  const { data, error } = await supabase
    .from('client_use_cases')
    .insert(rows)
    .select('id');

  if (error) {
    throw new Error(`Failed to save use cases: ${error.message}`);
  }

  return (data || []).map((row) => row.id);
}

/**
 * Save evaluations for use cases
 * Looks up use case PKs by (client_id, use_case_id)
 */
export async function saveEvaluations(input: SaveEvaluationsInput): Promise<void> {
  const { clientId, evaluations } = input;

  // Get mapping of use_case_id -> PK
  const { data: useCases, error: lookupError } = await supabase
    .from('client_use_cases')
    .select('id, use_case_id')
    .eq('client_id', clientId);

  if (lookupError) {
    throw new Error(`Failed to lookup use cases: ${lookupError.message}`);
  }

  const useCaseMap = new Map<string, string>();
  for (const uc of useCases || []) {
    useCaseMap.set(uc.use_case_id, uc.id);
  }

  // Build evaluation rows
  const rows = evaluations
    .map((ev) => {
      const useCasePk = useCaseMap.get(ev.useCaseId);
      if (!useCasePk) {
        console.warn(`Use case ${ev.useCaseId} not found for client ${clientId}`);
        return null;
      }

      return {
        use_case_pk: useCasePk,
        feasibility_score: ev.feasibilityScore,
        feasibility_confidence: ev.feasibilityConfidence,
        feasibility_rationale: ev.feasibilityRationale,
        business_impact_score: ev.businessImpactScore,
        business_impact_confidence: ev.businessImpactConfidence,
        business_impact_rationale: ev.businessImpactRationale,
        technical_complexity_score: ev.technicalComplexityScore,
        technical_complexity_rationale: ev.technicalComplexityRationale,
        open_questions: ev.openQuestions,
        risks: ev.risks,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (rows.length === 0) {
    return;
  }

  // Upsert evaluations
  const { error } = await supabase
    .from('use_case_evaluations')
    .upsert(rows, { onConflict: 'use_case_pk' });

  if (error) {
    throw new Error(`Failed to save evaluations: ${error.message}`);
  }
}

/**
 * Save rankings for use cases and ranking metadata
 */
export async function saveRankings(input: SaveRankingsInput): Promise<void> {
  const { clientId, methodology, clientPriorities, scoringBreakdown, rankings } = input;

  // 1. Upsert client ranking metadata
  const { error: metaError } = await supabase
    .from('client_rankings')
    .upsert(
      {
        client_id: clientId,
        methodology,
        client_priorities: clientPriorities,
        feasibility_weight: scoringBreakdown.feasibilityWeight,
        business_impact_weight: scoringBreakdown.businessImpactWeight,
        technical_complexity_weight: scoringBreakdown.technicalComplexityWeight,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'client_id' }
    );

  if (metaError) {
    throw new Error(`Failed to save ranking metadata: ${metaError.message}`);
  }

  // 2. Get mapping of use_case_id -> PK
  const { data: useCases, error: lookupError } = await supabase
    .from('client_use_cases')
    .select('id, use_case_id')
    .eq('client_id', clientId);

  if (lookupError) {
    throw new Error(`Failed to lookup use cases: ${lookupError.message}`);
  }

  const useCaseMap = new Map<string, string>();
  for (const uc of useCases || []) {
    useCaseMap.set(uc.use_case_id, uc.id);
  }

  // 3. Build ranking rows
  const rows = rankings
    .map((rk) => {
      const useCasePk = useCaseMap.get(rk.useCaseId);
      if (!useCasePk) {
        console.warn(`Use case ${rk.useCaseId} not found for client ${clientId}`);
        return null;
      }

      return {
        use_case_pk: useCasePk,
        rank: rk.rank,
        is_top_five: rk.isTopFive,
        composite_score: rk.compositeScore,
        ranking_rationale: rk.rankingRationale,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (rows.length === 0) {
    return;
  }

  // 4. Upsert rankings
  const { error } = await supabase
    .from('use_case_rankings')
    .upsert(rows, { onConflict: 'use_case_pk' });

  if (error) {
    throw new Error(`Failed to save rankings: ${error.message}`);
  }
}

/**
 * Load use cases for a client (basic data only)
 */
export async function loadUseCases(clientId: string): Promise<ClientUseCaseRow[]> {
  const { data, error } = await supabase
    .from('client_use_cases')
    .select('*')
    .eq('client_id', clientId)
    .order('sort_order');

  if (error) {
    throw new Error(`Failed to load use cases: ${error.message}`);
  }

  return (data || []) as ClientUseCaseRow[];
}

/**
 * Load use cases with full details (evaluation + ranking) using the view
 */
export async function loadUseCasesWithDetails(
  clientId: string,
  filters?: UseCaseFilters
): Promise<UseCaseWithDetails[]> {
  let query = supabase
    .from('use_cases_with_details')
    .select('*')
    .eq('client_id', clientId);

  if (filters?.topFiveOnly) {
    query = query.eq('is_top_five', true);
  }

  if (filters?.minFeasibility) {
    query = query.gte('feasibility_score', filters.minFeasibility);
  }

  if (filters?.minBusinessImpact) {
    query = query.gte('business_impact_score', filters.minBusinessImpact);
  }

  // Order by rank if available, otherwise by sort_order via use_case_id
  query = query.order('rank', { ascending: true, nullsFirst: false });

  if (filters?.limit) {
    query = query.limit(filters.limit);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Failed to load use cases with details: ${error.message}`);
  }

  return (data || []) as UseCaseWithDetails[];
}

/**
 * Load top 5 ranked use cases for a client
 */
export async function loadTopFiveUseCases(clientId: string): Promise<UseCaseWithDetails[]> {
  return loadUseCasesWithDetails(clientId, { topFiveOnly: true });
}
