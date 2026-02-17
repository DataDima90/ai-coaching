/**
 * CRUD operations for synthesis-related normalized tables
 * Tables: client_synthesis, strategic_themes, insight_connections
 */

import { supabase } from '../supabase';
import type {
  StrategicSynthesis,
  StrategicTheme,
  InsightConnection,
} from '@/types/synthesis';

/**
 * Save synthesis data to normalized tables.
 * Upserts client_synthesis, delete/inserts themes and connections.
 */
export async function saveSynthesis(
  clientId: string,
  synthesis: StrategicSynthesis
): Promise<string> {
  // 1. Upsert synthesis record
  const { data: synthRow, error: synthError } = await supabase
    .from('client_synthesis')
    .upsert(
      {
        client_id: clientId,
        executive_brief: synthesis.executiveBrief,
        key_findings: synthesis.keyFindings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'client_id' }
    )
    .select('id')
    .single();

  if (synthError) {
    throw new Error(`Failed to save synthesis: ${synthError.message}`);
  }

  const synthesisId = synthRow.id;

  // 2. Delete existing children (we'll re-insert)
  await Promise.all([
    supabase.from('strategic_themes').delete().eq('synthesis_id', synthesisId),
    supabase.from('insight_connections').delete().eq('synthesis_id', synthesisId),
  ]);

  // 3. Insert strategic themes
  if (synthesis.themes.length > 0) {
    const themeRows = synthesis.themes.map((theme, index) => ({
      synthesis_id: synthesisId,
      theme: theme.theme,
      priority: theme.priority,
      executive_summary: theme.executiveSummary,
      so_what: theme.soWhat,
      recommendation: theme.recommendation,
      pain_points: JSON.stringify(theme.painPoints),
      affected_processes: JSON.stringify(theme.affectedProcesses),
      opportunities: JSON.stringify(theme.opportunities),
      sort_order: index,
    }));

    const { error: themeError } = await supabase.from('strategic_themes').insert(themeRows);
    if (themeError) {
      console.error('Failed to save strategic themes:', themeError);
    }
  }

  // 4. Insert insight connections
  if (synthesis.connectionMatrix.length > 0) {
    const connectionRows = synthesis.connectionMatrix.map((conn) => ({
      synthesis_id: synthesisId,
      pain_point_title: conn.painPointTitle,
      process_name: conn.processName,
      relationship: conn.relationship,
      severity: conn.severity,
    }));

    const { error: connError } = await supabase.from('insight_connections').insert(connectionRows);
    if (connError) {
      console.error('Failed to save insight connections:', connError);
    }
  }

  return synthesisId;
}

/**
 * Load synthesis data for a client, reconstructed as StrategicSynthesis
 */
export async function loadSynthesis(clientId: string): Promise<StrategicSynthesis | null> {
  // Load synthesis record
  const { data: synthRow, error: synthError } = await supabase
    .from('client_synthesis')
    .select('*')
    .eq('client_id', clientId)
    .maybeSingle();

  if (synthError) {
    throw new Error(`Failed to load synthesis: ${synthError.message}`);
  }

  if (!synthRow) {
    return null;
  }

  // Load children in parallel
  const [themesResult, connectionsResult] = await Promise.all([
    supabase
      .from('strategic_themes')
      .select('*')
      .eq('synthesis_id', synthRow.id)
      .order('sort_order'),
    supabase
      .from('insight_connections')
      .select('*')
      .eq('synthesis_id', synthRow.id),
  ]);

  // Reconstruct StrategicTheme[]
  const themes: StrategicTheme[] = (themesResult.data || []).map((row) => ({
    theme: row.theme,
    priority: row.priority as 1 | 2 | 3,
    executiveSummary: row.executive_summary,
    soWhat: row.so_what,
    recommendation: row.recommendation,
    painPoints: typeof row.pain_points === 'string'
      ? JSON.parse(row.pain_points)
      : (row.pain_points || []),
    affectedProcesses: typeof row.affected_processes === 'string'
      ? JSON.parse(row.affected_processes)
      : (row.affected_processes || []),
    opportunities: typeof row.opportunities === 'string'
      ? JSON.parse(row.opportunities)
      : (row.opportunities || []),
  }));

  // Reconstruct InsightConnection[]
  const connectionMatrix: InsightConnection[] = (connectionsResult.data || []).map((row) => ({
    painPointTitle: row.pain_point_title,
    processName: row.process_name,
    relationship: row.relationship,
    severity: row.severity as 'critical' | 'significant' | 'minor',
  }));

  return {
    themes,
    executiveBrief: synthRow.executive_brief,
    keyFindings: synthRow.key_findings || [],
    connectionMatrix,
  };
}
