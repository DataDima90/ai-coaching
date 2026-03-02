/**
 * CRUD layer for the Strategic Overview v3 model (ATLAS agent output).
 * UI label: "Gesamtbild"
 * Tables: strategic_overviews (JSONB), strategic_tensions, leverage_points,
 *         knowledge_gaps, opportunity_clusters
 */

import { supabase } from './supabase';
import type {
  StrategicOverview,
  StrategicTension,
  LeveragePoint,
  KnowledgeGap,
  OpportunityCluster,
  FullStrategicOverview,
  AtlasOverviewResultV3,
  ClusterStatus,
} from '@/types/gesamtbild';

// ── Load Full Strategic Overview ─────────────────────────────

/**
 * Load the current strategic overview for a client, including all child entities.
 * Returns null if no overview exists yet.
 */
export async function loadStrategicOverview(clientId: string): Promise<FullStrategicOverview | null> {
  const { data: overview, error } = await supabase
    .from('strategic_overviews')
    .select('*')
    .eq('client_id', clientId)
    .single();

  if (error || !overview) return null;

  // Load all child entities in parallel
  const [tensions, leveragePoints, gaps, clusters] = await Promise.all([
    loadStrategicTensions(overview.id),
    loadLeveragePoints(overview.id),
    loadKnowledgeGaps(overview.id),
    loadOpportunityClusters(overview.id),
  ]);

  return {
    ...(overview as StrategicOverview),
    strategic_tensions: tensions,
    leverage_points: leveragePoints,
    knowledge_gaps: gaps,
    opportunity_clusters: clusters,
  };
}

// ── Load Individual Child Tables ─────────────────────────────

async function loadStrategicTensions(overviewId: string): Promise<StrategicTension[]> {
  const { data, error } = await supabase
    .from('strategic_tensions')
    .select('*')
    .eq('overview_id', overviewId)
    .order('sort_order');

  if (error) throw new Error(`Failed to load strategic tensions: ${error.message}`);
  return (data ?? []) as StrategicTension[];
}

async function loadLeveragePoints(overviewId: string): Promise<LeveragePoint[]> {
  const { data, error } = await supabase
    .from('leverage_points')
    .select('*')
    .eq('overview_id', overviewId)
    .order('sort_order');

  if (error) throw new Error(`Failed to load leverage points: ${error.message}`);
  return (data ?? []) as LeveragePoint[];
}

async function loadKnowledgeGaps(overviewId: string): Promise<KnowledgeGap[]> {
  const { data, error } = await supabase
    .from('knowledge_gaps')
    .select('*')
    .eq('overview_id', overviewId)
    .order('created_at');

  if (error) throw new Error(`Failed to load knowledge gaps: ${error.message}`);
  return (data ?? []) as KnowledgeGap[];
}

async function loadOpportunityClusters(overviewId: string): Promise<OpportunityCluster[]> {
  const { data, error } = await supabase
    .from('opportunity_clusters')
    .select('*')
    .eq('overview_id', overviewId)
    .neq('status', 'archived')
    .order('sort_order');

  if (error) throw new Error(`Failed to load opportunity clusters: ${error.message}`);
  return (data ?? []) as OpportunityCluster[];
}

// ── Save Strategic Overview (upsert: create or update) ───────

/**
 * Saves a complete strategic overview v3 from ATLAS output.
 * If an overview already exists for this client, it replaces children
 * and increments the version number.
 */
export async function saveStrategicOverview(
  clientId: string,
  result: AtlasOverviewResultV3
): Promise<{ overviewId: string; version: number }> {
  // Check for existing overview
  const { data: existing } = await supabase
    .from('strategic_overviews')
    .select('id, version')
    .eq('client_id', clientId)
    .single();

  let overviewId: string;
  let version: number;

  if (existing) {
    // Update existing overview
    overviewId = existing.id;
    version = (existing.version ?? 1) + 1;

    await supabase
      .from('strategic_overviews')
      .update({
        narrative: result.narrative,
        core_challenges: result.core_challenges,
        internal_assessment: result.internal_assessment,
        maturity_profile: result.maturity_profile,
        market_context: result.market_context,
        confidence: result.confidence,
        methodology_note: result.methodology_note,
        updated_by: 'agent:atlas',
        version,
        updated_at: new Date().toISOString(),
      })
      .eq('id', overviewId);

    // Delete old children (will be re-inserted)
    await Promise.all([
      supabase.from('strategic_tensions').delete().eq('overview_id', overviewId),
      supabase.from('leverage_points').delete().eq('overview_id', overviewId),
      supabase.from('knowledge_gaps').delete().eq('overview_id', overviewId),
      supabase.from('opportunity_clusters').delete().eq('overview_id', overviewId),
    ]);
  } else {
    // Create new overview
    version = 1;
    const { data: newRecord, error } = await supabase
      .from('strategic_overviews')
      .insert({
        client_id: clientId,
        narrative: result.narrative,
        core_challenges: result.core_challenges,
        internal_assessment: result.internal_assessment,
        maturity_profile: result.maturity_profile,
        market_context: result.market_context,
        confidence: result.confidence,
        methodology_note: result.methodology_note,
        version: 1,
      })
      .select('id')
      .single();

    if (error || !newRecord) throw new Error(`Failed to create strategic overview: ${error?.message}`);
    overviewId = newRecord.id;
  }

  // Insert strategic tensions
  if (result.strategic_tensions.length > 0) {
    const tensionRows = result.strategic_tensions.map((t, i) => ({
      overview_id: overviewId,
      title: t.title,
      description: t.description,
      why_blocking: t.why_blocking,
      addresses_challenge_indices: t.addresses_challenge_indices,
      finding_ids: t.finding_ids,
      reasoning_chains: t.reasoning_chains,
      sort_order: i,
    }));
    await supabase.from('strategic_tensions').insert(tensionRows);
  }

  // Insert leverage points
  if (result.leverage_points.length > 0) {
    const lpRows = result.leverage_points.map((lp, i) => ({
      overview_id: overviewId,
      title: lp.title,
      description: lp.description,
      multiplier_effect: lp.multiplier_effect,
      feasibility: lp.feasibility,
      addresses_challenge_indices: lp.addresses_challenge_indices,
      addresses_finding_ids: lp.addresses_finding_ids,
      reasoning_chains: lp.reasoning_chains,
      sort_order: i,
    }));
    await supabase.from('leverage_points').insert(lpRows);
  }

  // Note: opportunity_clusters are NOT saved from ATLAS — they will be
  // produced by a separate Strategy agent in the future.

  // Insert knowledge gaps
  if (result.knowledge_gaps.length > 0) {
    const gapRows = result.knowledge_gaps.map((g) => ({
      overview_id: overviewId,
      gap_type: g.gap_type,
      dimension: g.dimension,
      gap_description: g.gap_description,
      recommendation: g.recommendation,
    }));
    await supabase.from('knowledge_gaps').insert(gapRows);
  }

  return { overviewId, version };
}

// ── Berater Edits ────────────────────────────────────────────

export async function updateClusterNote(
  clusterId: string,
  note: string | null
): Promise<void> {
  const { error } = await supabase
    .from('opportunity_clusters')
    .update({
      consultant_note: note,
      updated_at: new Date().toISOString(),
    })
    .eq('id', clusterId);

  if (error) throw new Error(`Failed to update cluster note: ${error.message}`);
}

export async function updateClusterStatus(
  clusterId: string,
  status: ClusterStatus
): Promise<void> {
  const { error } = await supabase
    .from('opportunity_clusters')
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', clusterId);

  if (error) throw new Error(`Failed to update cluster status: ${error.message}`);
}

export async function resolveKnowledgeGap(gapId: string): Promise<void> {
  const { error } = await supabase
    .from('knowledge_gaps')
    .update({ resolved: true })
    .eq('id', gapId);

  if (error) throw new Error(`Failed to resolve knowledge gap: ${error.message}`);
}

// ── Check if overview needs update ──────────────────────────

/**
 * Returns true if there are findings newer than the current strategic overview.
 */
export async function hasFindingsNewerThanOverview(clientId: string): Promise<boolean> {
  const { data: overview } = await supabase
    .from('strategic_overviews')
    .select('updated_at')
    .eq('client_id', clientId)
    .single();

  if (!overview) return false;

  const { data: newerFindings } = await supabase
    .from('findings')
    .select('id')
    .eq('client_id', clientId)
    .neq('status', 'superseded')
    .gt('updated_at', overview.updated_at)
    .limit(1);

  return (newerFindings?.length ?? 0) > 0;
}
