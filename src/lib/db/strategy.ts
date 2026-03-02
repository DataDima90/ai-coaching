/**
 * CRUD layer for the Strategy model (COMPASS agent output).
 * UI label: "Strategie"
 * Tables: strategy_results (JSONB), action_fields, action_field_measures
 *
 * Version-aware:
 * - version >= 3: v3 (4-Bewegungen). JSONB columns reused:
 *     thesis ← these, vision ← logik, top5 ← initiativen, connection_matrix ← konfidenz
 *     scenarios/contingency_scenarios/prerequisites ← null
 *   action_fields table ← 5 initiatives (rank as sort_order)
 * - version < 3: v2 (7-step). Loaded as before.
 */

import { supabase } from './supabase';
import type {
  StrategyResult,
  ActionField,
  ActionFieldMeasure,
  ActionFieldWithMeasures,
  FullStrategyResult,
  CompassStrategyResult,
  CompassStrategyV3Result,
  StrategicTheseV3,
  StrategicLogikV3,
  StrategicInitiativenV3,
  StrategicKonfidenzV3,
} from '@/types/strategy';

// ── Load Full Strategy Result ────────────────────────────────

export async function loadStrategyResult(clientId: string): Promise<FullStrategyResult | null> {
  const { data: strategy, error } = await supabase
    .from('strategy_results')
    .select('*')
    .eq('client_id', clientId)
    .single();

  if (error || !strategy) return null;

  // Load action fields with their measures
  const actionFields = await loadActionFieldsWithMeasures(strategy.id);

  return {
    ...(strategy as StrategyResult),
    action_fields: actionFields,
  };
}

// ── Load Action Fields with Measures ─────────────────────────

async function loadActionFieldsWithMeasures(strategyId: string): Promise<ActionFieldWithMeasures[]> {
  const { data: fields, error } = await supabase
    .from('action_fields')
    .select('*')
    .eq('strategy_id', strategyId)
    .order('sort_order');

  if (error) throw new Error(`Failed to load action fields: ${error.message}`);
  if (!fields || fields.length === 0) return [];

  // Load all measures for all fields in one query
  const fieldIds = fields.map((f) => f.id);
  const { data: measures, error: measError } = await supabase
    .from('action_field_measures')
    .select('*')
    .in('action_field_id', fieldIds)
    .order('sort_order');

  if (measError) throw new Error(`Failed to load measures: ${measError.message}`);

  // Group measures by action_field_id
  const measuresByField = new Map<string, ActionFieldMeasure[]>();
  for (const m of (measures ?? []) as ActionFieldMeasure[]) {
    const existing = measuresByField.get(m.action_field_id) ?? [];
    existing.push(m);
    measuresByField.set(m.action_field_id, existing);
  }

  return (fields as ActionField[]).map((field) => ({
    ...field,
    measures: measuresByField.get(field.id) ?? [],
  }));
}

// ── Detect v3 data format ────────────────────────────────────
// Version number alone is unreliable (v2 saves increment it past 3).
// Check for a v3-specific field in the JSONB data instead.

export function isV3StrategyData(strategy: StrategyResult): boolean {
  const thesis = strategy.thesis as unknown as Record<string, unknown> | null;
  return thesis != null && 'central_thesis' in thesis;
}

// ── Reconstruct v3 result from DB row ────────────────────────

export function reconstructV3FromDb(strategy: StrategyResult, actionFields: ActionFieldWithMeasures[]): CompassStrategyV3Result {
  return {
    these: strategy.thesis as unknown as StrategicTheseV3,
    logik: strategy.vision as unknown as StrategicLogikV3,
    initiativen: strategy.top5 as unknown as StrategicInitiativenV3,
    konfidenz: strategy.connection_matrix as unknown as StrategicKonfidenzV3,
    repositioning_check: strategy.repositioning_check ?? undefined,
  };
}

// ── Save v3 Strategy Result ──────────────────────────────────

export async function saveStrategyV3Result(
  clientId: string,
  result: CompassStrategyV3Result
): Promise<{ strategyId: string; version: number }> {
  // Check for existing strategy
  const { data: existing } = await supabase
    .from('strategy_results')
    .select('id, version')
    .eq('client_id', clientId)
    .single();

  let strategyId: string;
  let version: number;

  // Map v3 result to DB columns (reuse JSONB columns)
  const dbPayload = {
    thesis: result.these,                      // StrategicTheseV3
    vision: result.logik,                      // StrategicLogikV3
    flywheel: null,
    top5: result.initiativen,                  // StrategicInitiativenV3
    connection_matrix: result.konfidenz,       // StrategicKonfidenzV3
    scenarios: null,                           // Out of scope for v3
    contingency_scenarios: null,               // Out of scope for v3
    repositioning_check: result.repositioning_check ?? null,
    maturity_assessment: null,                 // Embedded in logik
    prerequisites: null,                       // Embedded in initiatives
    competitive_gap: null,                     // Embedded in logik
    confidence: result.konfidenz.overall_confidence,
    methodology_note: result.konfidenz.methodology_note,
  };

  if (existing) {
    strategyId = existing.id;
    version = (existing.version ?? 1) + 1;
    // Ensure v3 — version floor at 3
    if (version < 3) version = 3;

    await supabase
      .from('strategy_results')
      .update({
        ...dbPayload,
        updated_by: 'agent:compass',
        version,
        updated_at: new Date().toISOString(),
      })
      .eq('id', strategyId);

    // Delete old action fields (CASCADE handles measures)
    await supabase.from('action_fields').delete().eq('strategy_id', strategyId);
  } else {
    version = 3;
    const { data: newRecord, error } = await supabase
      .from('strategy_results')
      .insert({
        client_id: clientId,
        ...dbPayload,
        version: 3,
      })
      .select('id')
      .single();

    if (error || !newRecord) throw new Error(`Failed to create strategy result: ${error?.message}`);
    strategyId = newRecord.id;
  }

  // Insert v3 initiatives as action_fields (for backward compat in UI queries)
  const initiatives = result.initiativen?.initiatives ?? [];
  for (const initiative of initiatives) {
    await supabase
      .from('action_fields')
      .insert({
        strategy_id: strategyId,
        title: initiative.title,
        so_what: initiative.description,
        priority: initiative.rank <= 2 ? 'P1' : initiative.rank <= 4 ? 'P2' : 'P3',
        dependencies: initiative.prerequisites,
        linked_leverage_point_ids: initiative.linked_leverage_point_ids,
        linked_finding_ids: initiative.linked_finding_ids,
        detail: {
          executive_summary: initiative.rationale,
          measures: [],
          risk_asymmetry: {
            downside: initiative.asymmetry.limited_downside,
            upside: initiative.asymmetry.large_upside,
          },
          stop_doing: [],
          open_questions: [],
        },
        sort_order: initiative.rank - 1,
      });
  }

  return { strategyId, version };
}

// ── Save Strategy Result (v2 — legacy, kept for backward compat) ──

export async function saveStrategyResult(
  clientId: string,
  result: CompassStrategyResult
): Promise<{ strategyId: string; version: number }> {
  // Check for existing strategy
  const { data: existing } = await supabase
    .from('strategy_results')
    .select('id, version')
    .eq('client_id', clientId)
    .single();

  let strategyId: string;
  let version: number;

  if (existing) {
    // Update existing strategy
    strategyId = existing.id;
    version = (existing.version ?? 1) + 1;

    await supabase
      .from('strategy_results')
      .update({
        thesis: result.thesis,
        vision: result.vision,
        flywheel: result.flywheel,
        top5: result.top5,
        connection_matrix: result.connection_matrix,
        scenarios: result.scenarios,
        contingency_scenarios: result.contingency_scenarios,
        repositioning_check: result.repositioning_check ?? null,
        maturity_assessment: result.maturity_assessment ?? null,
        prerequisites: result.prerequisites ?? null,
        competitive_gap: result.competitive_gap ?? null,
        confidence: result.confidence,
        methodology_note: result.methodology_note,
        updated_by: 'agent:compass',
        version,
        updated_at: new Date().toISOString(),
      })
      .eq('id', strategyId);

    // Delete old children (CASCADE will handle measures)
    await supabase.from('action_fields').delete().eq('strategy_id', strategyId);
  } else {
    // Create new strategy
    version = 1;
    const { data: newRecord, error } = await supabase
      .from('strategy_results')
      .insert({
        client_id: clientId,
        thesis: result.thesis,
        vision: result.vision,
        flywheel: result.flywheel,
        top5: result.top5,
        connection_matrix: result.connection_matrix,
        scenarios: result.scenarios,
        contingency_scenarios: result.contingency_scenarios,
        repositioning_check: result.repositioning_check ?? null,
        maturity_assessment: result.maturity_assessment ?? null,
        prerequisites: result.prerequisites ?? null,
        competitive_gap: result.competitive_gap ?? null,
        confidence: result.confidence,
        methodology_note: result.methodology_note,
        version: 1,
      })
      .select('id')
      .single();

    if (error || !newRecord) throw new Error(`Failed to create strategy result: ${error?.message}`);
    strategyId = newRecord.id;
  }

  // Insert action fields + measures
  for (let i = 0; i < result.action_fields.length; i++) {
    const field = result.action_fields[i];

    const { data: fieldRow, error: fieldError } = await supabase
      .from('action_fields')
      .insert({
        strategy_id: strategyId,
        title: field.title,
        so_what: field.so_what,
        priority: field.priority,
        dependencies: field.dependencies,
        linked_leverage_point_ids: field.linked_leverage_point_ids,
        linked_finding_ids: field.linked_finding_ids,
        detail: field.detail,
        sort_order: i,
      })
      .select('id')
      .single();

    if (fieldError || !fieldRow) throw new Error(`Failed to insert action field: ${fieldError?.message}`);

    // Insert measures for this field
    if (field.detail.measures.length > 0) {
      const measureRows = field.detail.measures.map((m, j) => ({
        action_field_id: fieldRow.id,
        title: m.title,
        description: m.description,
        measure_type: m.measure_type,
        confidence: m.confidence,
        data_basis: m.data_basis,
        linked_finding_ids: m.linked_finding_ids,
        sort_order: j,
      }));
      await supabase.from('action_field_measures').insert(measureRows);
    }
  }

  return { strategyId, version };
}

// ── Staleness Check ──────────────────────────────────────────

export async function hasOverviewNewerThanStrategy(clientId: string): Promise<boolean> {
  const { data: strategy } = await supabase
    .from('strategy_results')
    .select('updated_at')
    .eq('client_id', clientId)
    .single();

  if (!strategy) return false;

  const { data: overview } = await supabase
    .from('strategic_overviews')
    .select('updated_at')
    .eq('client_id', clientId)
    .single();

  if (!overview) return false;

  return new Date(overview.updated_at) > new Date(strategy.updated_at);
}

// ── Consultant Edits ─────────────────────────────────────────

export async function updateActionFieldNote(
  fieldId: string,
  note: string | null
): Promise<void> {
  const { error } = await supabase
    .from('action_fields')
    .update({
      consultant_note: note,
      updated_at: new Date().toISOString(),
    })
    .eq('id', fieldId);

  if (error) throw new Error(`Failed to update action field note: ${error.message}`);
}
