/**
 * CRUD + Accumulation engine for the Ausgangslage knowledge model.
 * Tables: findings, citations, dimension_summaries
 */

import { supabase } from './supabase';
import type {
  AusganglageDimensionKey,
  Finding,
  FindingNote,
  FindingRow,
  Citation,
  CitationRow,
  DimensionSummary,
  DimensionSummaryRow,
  ExtractedFinding,
  FindingConfidence,
  StakeholderLevel,
} from '@/types/ausgangslage';

// ── Load Findings ───────────────────────────────────────

/**
 * Load all findings for a client, optionally filtered by dimension.
 * Each finding includes its citations (loaded in a second query, then merged).
 */
export async function loadFindings(
  clientId: string,
  dimension?: AusganglageDimensionKey
): Promise<Finding[]> {
  let query = supabase
    .from('findings')
    .select('*')
    .eq('client_id', clientId)
    .neq('status', 'superseded')
    .order('dimension')
    .order('sort_order');

  if (dimension) {
    query = query.eq('dimension', dimension);
  }

  const { data: findingRows, error } = await query;
  if (error) throw new Error(`Failed to load findings: ${error.message}`);
  if (!findingRows || findingRows.length === 0) return [];

  // Load all citations for these findings in one query
  const findingIds = findingRows.map((f: FindingRow) => f.id);
  const { data: citationRows, error: citError } = await supabase
    .from('citations')
    .select('*')
    .in('finding_id', findingIds)
    .order('position_index', { ascending: true, nullsFirst: false });

  if (citError) {
    console.error('Failed to load citations:', citError);
  }

  // Group citations by finding_id
  const citationsByFinding = new Map<string, Citation[]>();
  for (const row of (citationRows ?? []) as CitationRow[]) {
    const list = citationsByFinding.get(row.finding_id) ?? [];
    list.push(toCitation(row));
    citationsByFinding.set(row.finding_id, list);
  }

  // Compute source_count (unique source_ids per finding)
  const sourceCountByFinding = new Map<string, number>();
  for (const [findingId, cits] of citationsByFinding) {
    const uniqueSources = new Set(cits.map((c) => c.source_id).filter(Boolean));
    sourceCountByFinding.set(findingId, uniqueSources.size);
  }

  return (findingRows as FindingRow[]).map((row) => ({
    ...toFinding(row),
    citations: citationsByFinding.get(row.id) ?? [],
    source_count: sourceCountByFinding.get(row.id) ?? 0,
  }));
}

/**
 * Load findings that came from a specific source.
 */
export async function loadFindingsBySource(sourceId: string): Promise<Finding[]> {
  // Find all finding_ids that have a citation from this source
  const { data: citRows, error: citError } = await supabase
    .from('citations')
    .select('finding_id')
    .eq('source_id', sourceId);

  if (citError) throw new Error(`Failed to query citations: ${citError.message}`);
  if (!citRows || citRows.length === 0) return [];

  const findingIds = [...new Set(citRows.map((r: { finding_id: string }) => r.finding_id))];

  const { data: findingRows, error } = await supabase
    .from('findings')
    .select('*')
    .in('id', findingIds)
    .order('dimension')
    .order('sort_order');

  if (error) throw new Error(`Failed to load findings: ${error.message}`);

  // Load citations for these findings
  const { data: allCitRows } = await supabase
    .from('citations')
    .select('*')
    .in('finding_id', findingIds);

  const citationsByFinding = new Map<string, Citation[]>();
  for (const row of (allCitRows ?? []) as CitationRow[]) {
    const list = citationsByFinding.get(row.finding_id) ?? [];
    list.push(toCitation(row));
    citationsByFinding.set(row.finding_id, list);
  }

  const sourceCountByFinding = new Map<string, number>();
  for (const [fId, cits] of citationsByFinding) {
    const uniqueSources = new Set(cits.map((c) => c.source_id).filter(Boolean));
    sourceCountByFinding.set(fId, uniqueSources.size);
  }

  return (findingRows as FindingRow[]).map((row) => ({
    ...toFinding(row),
    citations: citationsByFinding.get(row.id) ?? [],
    source_count: sourceCountByFinding.get(row.id) ?? 0,
  }));
}

/**
 * Load compact finding summaries (for passing to SCOUT as context).
 */
export async function loadFindingContext(clientId: string): Promise<{
  dimension: string;
  title: string;
  status: string;
  confidence: string;
  citation_count: number;
}[]> {
  const { data: findings, error } = await supabase
    .from('findings')
    .select('id, dimension, title, status, confidence')
    .eq('client_id', clientId)
    .neq('status', 'superseded')
    .order('dimension');

  if (error) throw new Error(`Failed to load finding context: ${error.message}`);
  if (!findings || findings.length === 0) return [];

  // Count citations per finding
  const findingIds = findings.map((f: { id: string }) => f.id);
  const { data: citCounts } = await supabase
    .from('citations')
    .select('finding_id')
    .in('finding_id', findingIds);

  const countMap = new Map<string, number>();
  for (const row of citCounts ?? []) {
    countMap.set(row.finding_id, (countMap.get(row.finding_id) ?? 0) + 1);
  }

  return findings.map((f: { id: string; dimension: string; title: string; status: string; confidence: string }) => ({
    dimension: f.dimension,
    title: f.title,
    status: f.status,
    confidence: f.confidence,
    citation_count: countMap.get(f.id) ?? 0,
  }));
}

// ── Save Findings (Accumulation Engine) ─────────────────

/**
 * Core accumulation logic: processes extracted findings from SCOUT,
 * either appending citations to existing findings or creating new ones.
 */
export async function saveFindings(
  clientId: string,
  extractedFindings: ExtractedFinding[],
  sourceId: string,
  sourceName: string
): Promise<{ created: number; updated: number; contested: number }> {
  // 1. Load existing findings for match resolution
  const { data: existingRows, error: loadError } = await supabase
    .from('findings')
    .select('id, dimension, title, status, confidence, description')
    .eq('client_id', clientId)
    .neq('status', 'superseded');

  if (loadError) throw new Error(`Failed to load existing findings: ${loadError.message}`);

  const existing = (existingRows ?? []) as {
    id: string; dimension: string; title: string;
    status: string; confidence: string; description: string;
  }[];

  let created = 0;
  let updated = 0;
  let contested = 0;

  for (const extracted of extractedFindings) {
    // Try to match with existing finding
    const match = extracted.match_hint
      ? existing.find(
          (e) => e.title.toLowerCase() === extracted.match_hint!.toLowerCase()
            && e.dimension === extracted.dimension
        )
      : null;

    if (match) {
      // Append citations to existing finding
      await insertCitations(match.id, sourceId, sourceName, extracted.citations);

      // Upgrade confidence if new source confirms
      const newConfidence = upgradeConfidence(match.confidence as FindingConfidence);
      await supabase
        .from('findings')
        .update({
          confidence: newConfidence,
          updated_by: 'agent:scout',
          updated_at: new Date().toISOString(),
        })
        .eq('id', match.id);

      updated++;
    } else {
      // Check if there's a potential contradiction (same dimension, similar topic)
      // SCOUT signals contradiction by NOT setting match_hint despite existing findings
      // with similar titles. For now, we just insert as new.
      const nextOrder = existing.filter((e) => e.dimension === extracted.dimension).length;

      const { data: newFinding, error: insertError } = await supabase
        .from('findings')
        .insert({
          client_id: clientId,
          dimension: extracted.dimension,
          title: extracted.title,
          description: extracted.description,
          severity: extracted.severity,
          status: 'confirmed',
          confidence: 'medium',
          tags: extracted.tags,
          created_by: 'agent:scout',
          updated_by: 'agent:scout',
          sort_order: nextOrder,
          affected_departments: extracted.affected_departments ?? [],
          affected_processes: extracted.affected_processes ?? [],
          stakeholder_level: extracted.stakeholder_level ?? null,
        })
        .select('id')
        .single();

      if (insertError) {
        console.error(`Failed to insert finding "${extracted.title}":`, insertError);
        continue;
      }

      await insertCitations(newFinding.id, sourceId, sourceName, extracted.citations);
      created++;
    }
  }

  return { created, updated, contested };
}

/**
 * Mark a finding as contested (called when contradiction detected).
 * Appends a note with the author name (agent or berater).
 */
export async function markContested(
  findingId: string,
  note: string,
  author: string = 'ORION'
): Promise<void> {
  // Load existing notes to append
  const { data: existing } = await supabase
    .from('findings')
    .select('notes')
    .eq('id', findingId)
    .single();

  const existingNotes: FindingNote[] = (existing?.notes as FindingNote[]) ?? [];
  const updatedNotes: FindingNote[] = [
    ...existingNotes,
    { author, text: note, created_at: new Date().toISOString() },
  ];

  await supabase
    .from('findings')
    .update({
      status: 'contested',
      notes: updatedNotes,
      updated_at: new Date().toISOString(),
    })
    .eq('id', findingId);
}

// ── Update Finding (Berater edits) ──────────────────────

export async function updateFinding(
  findingId: string,
  patch: {
    title?: string;
    description?: string;
    severity?: string | null;
    status?: string;
    tags?: string[];
    confidence?: FindingConfidence;
    affected_departments?: string[];
    affected_processes?: string[];
    stakeholder_level?: StakeholderLevel | null;
  }
): Promise<void> {
  const { error } = await supabase
    .from('findings')
    .update({
      ...patch,
      updated_by: 'berater',
      updated_at: new Date().toISOString(),
    })
    .eq('id', findingId);

  if (error) throw new Error(`Failed to update finding: ${error.message}`);
}

/**
 * Append a note to a finding's notes array.
 * Author can be an agent name ('SCOUT', 'SENTINEL') or berater name ('Dimitri Wilhelm').
 */
export async function addFindingNote(
  findingId: string,
  author: string,
  text: string
): Promise<void> {
  const { data: existing } = await supabase
    .from('findings')
    .select('notes')
    .eq('id', findingId)
    .single();

  const existingNotes: FindingNote[] = (existing?.notes as FindingNote[]) ?? [];
  const updatedNotes: FindingNote[] = [
    ...existingNotes,
    { author, text, created_at: new Date().toISOString() },
  ];

  const { error } = await supabase
    .from('findings')
    .update({
      notes: updatedNotes,
      updated_at: new Date().toISOString(),
    })
    .eq('id', findingId);

  if (error) throw new Error(`Failed to add note: ${error.message}`);
}

// ── Delete Finding (soft-delete → superseded) ───────────

/**
 * Soft-deletes a finding by setting status to 'superseded'.
 * The finding is preserved for audit trail but excluded from all queries.
 */
export async function deleteFinding(findingId: string): Promise<void> {
  const { error } = await supabase
    .from('findings')
    .update({
      status: 'superseded',
      updated_by: 'berater',
      updated_at: new Date().toISOString(),
    })
    .eq('id', findingId);

  if (error) throw new Error(`Failed to delete finding: ${error.message}`);
}

// ── Create Manual Finding (Berater adds via chat) ───────

/**
 * Creates a new finding manually (not from SCOUT extraction).
 * No citations needed — manual findings are consultant assessments.
 */
export async function createManualFinding(
  clientId: string,
  data: {
    dimension: AusganglageDimensionKey;
    title: string;
    description: string;
    severity?: string | null;
    tags?: string[];
    affected_departments?: string[];
    affected_processes?: string[];
    stakeholder_level?: StakeholderLevel | null;
    note?: { author: string; text: string } | null;
  }
): Promise<{ id: string }> {
  // Get next sort_order for this dimension
  const { data: existing } = await supabase
    .from('findings')
    .select('sort_order')
    .eq('client_id', clientId)
    .eq('dimension', data.dimension)
    .neq('status', 'superseded')
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextOrder = existing && existing.length > 0 ? (existing[0].sort_order ?? 0) + 1 : 0;

  const notes: FindingNote[] = data.note
    ? [{ author: data.note.author, text: data.note.text, created_at: new Date().toISOString() }]
    : [];

  const { data: newFinding, error } = await supabase
    .from('findings')
    .insert({
      client_id: clientId,
      dimension: data.dimension,
      title: data.title,
      description: data.description,
      severity: data.severity ?? null,
      status: 'confirmed',
      confidence: 'medium',
      tags: data.tags ?? [],
      created_by: 'berater',
      updated_by: 'berater',
      sort_order: nextOrder,
      affected_departments: data.affected_departments ?? [],
      affected_processes: data.affected_processes ?? [],
      stakeholder_level: data.stakeholder_level ?? null,
      notes,
    })
    .select('id')
    .single();

  if (error) throw new Error(`Failed to create manual finding: ${error.message}`);
  return { id: newFinding.id };
}

// ── Dimension Summaries ─────────────────────────────────

export async function loadDimensionSummaries(
  clientId: string
): Promise<DimensionSummary[]> {
  const { data, error } = await supabase
    .from('dimension_summaries')
    .select('*')
    .eq('client_id', clientId)
    .order('dimension');

  if (error) throw new Error(`Failed to load dimension summaries: ${error.message}`);
  return ((data ?? []) as DimensionSummaryRow[]).map(toDimensionSummary);
}

export async function upsertDimensionSummary(
  clientId: string,
  dimension: AusganglageDimensionKey,
  summary: {
    summary_text: string;
    key_insight: string;
    finding_count: number;
    reifegrad?: number | null;
    confidence: FindingConfidence;
  }
): Promise<void> {
  const { error } = await supabase
    .from('dimension_summaries')
    .upsert(
      {
        client_id: clientId,
        dimension,
        ...summary,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'client_id,dimension' }
    );

  if (error) throw new Error(`Failed to upsert dimension summary: ${error.message}`);
}

// ── Aggregate Counts (for overview) ─────────────────────

export async function loadFindingCounts(
  clientId: string
): Promise<Record<AusganglageDimensionKey, number>> {
  const { data, error } = await supabase
    .from('findings')
    .select('dimension')
    .eq('client_id', clientId)
    .neq('status', 'superseded');

  if (error) throw new Error(`Failed to count findings: ${error.message}`);

  const counts: Record<string, number> = {};
  for (const row of data ?? []) {
    counts[row.dimension] = (counts[row.dimension] ?? 0) + 1;
  }
  return counts as Record<AusganglageDimensionKey, number>;
}

// ── Facet Stats (for Übersicht tab) ─────────────────────

export async function loadFacetStats(clientId: string): Promise<{
  departmentCounts: Record<string, number>;
  totalFindings: number;
}> {
  const { data, error } = await supabase
    .from('findings')
    .select('affected_departments')
    .eq('client_id', clientId)
    .neq('status', 'superseded');

  if (error) throw new Error(`Failed to load facet stats: ${error.message}`);

  const counts: Record<string, number> = {};
  let total = 0;
  for (const row of data ?? []) {
    total++;
    for (const dept of (row.affected_departments ?? [])) {
      counts[dept] = (counts[dept] ?? 0) + 1;
    }
  }
  return { departmentCounts: counts, totalFindings: total };
}

// ── Internal Helpers ────────────────────────────────────

async function insertCitations(
  findingId: string,
  sourceId: string,
  sourceName: string,
  citations: { quote: string; speaker: string | null; position_label: string | null; position_index: number | null }[]
): Promise<void> {
  if (citations.length === 0) return;

  const rows = citations.map((c) => ({
    finding_id: findingId,
    source_id: sourceId,
    source_name: sourceName,
    quote: c.quote,
    speaker: c.speaker,
    position_label: c.position_label,
    position_index: c.position_index,
  }));

  const { error } = await supabase.from('citations').insert(rows);
  if (error) {
    console.error('Failed to insert citations:', error);
  }
}

function upgradeConfidence(current: FindingConfidence): FindingConfidence {
  // More sources = higher confidence
  if (current === 'low') return 'medium';
  if (current === 'medium') return 'high';
  return 'high'; // Already high, stays high
}

function toFinding(row: FindingRow): Omit<Finding, 'citations' | 'source_count'> {
  return {
    id: row.id,
    client_id: row.client_id,
    dimension: row.dimension as AusganglageDimensionKey,
    title: row.title,
    description: row.description,
    severity: row.severity as Finding['severity'],
    status: row.status as Finding['status'],
    confidence: row.confidence as Finding['confidence'],
    tags: row.tags ?? [],
    created_by: row.created_by,
    updated_by: row.updated_by,
    notes: (row.notes as FindingNote[]) ?? [],
    sort_order: row.sort_order,
    created_at: row.created_at,
    updated_at: row.updated_at,
    affected_departments: row.affected_departments ?? [],
    affected_processes: row.affected_processes ?? [],
    stakeholder_level: row.stakeholder_level as StakeholderLevel | null,
  };
}

function toCitation(row: CitationRow): Citation {
  return {
    id: row.id,
    finding_id: row.finding_id,
    source_id: row.source_id ?? '',
    source_name: row.source_name,
    quote: row.quote,
    speaker: row.speaker,
    position_label: row.position_label,
    position_index: row.position_index,
    created_at: row.created_at,
  };
}

function toDimensionSummary(row: DimensionSummaryRow): DimensionSummary {
  return {
    id: row.id,
    client_id: row.client_id,
    dimension: row.dimension as AusganglageDimensionKey,
    summary_text: row.summary_text,
    key_insight: row.key_insight,
    finding_count: row.finding_count,
    reifegrad: row.reifegrad as DimensionSummary['reifegrad'],
    confidence: row.confidence as DimensionSummary['confidence'],
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
