import { supabase } from './supabase';
import type { ClientResearch, ResearchConfidence, ResearchDimensions, ResearchSource } from '@/types/research';

export async function saveResearch(
  clientId: string,
  companyName: string,
  result: {
    detectedIndustry: string;
    overallSummary: string;
    overallConfidence: ResearchConfidence;
    keyHighlights?: string[];
    dimensions: ResearchDimensions;
    sources: ResearchSource[];
  },
  agentModel: string,
  durationMs: number,
  searchCount: number
): Promise<ClientResearch> {
  const { data, error } = await supabase
    .from('client_research')
    .upsert(
      {
        client_id: clientId,
        company_name: companyName,
        status: 'completed',
        detected_industry: result.detectedIndustry,
        dimensions: result.dimensions,
        overall_summary: result.overallSummary,
        overall_confidence: result.overallConfidence,
        key_highlights: result.keyHighlights ?? [],
        agent_model: agentModel,
        duration_ms: durationMs,
        search_count: searchCount,
        sources: result.sources,
        error_message: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'client_id' }
    )
    .select('*')
    .single();

  if (error) throw new Error(`Failed to save research: ${error.message}`);
  return data as ClientResearch;
}

export async function loadResearch(clientId: string): Promise<ClientResearch | null> {
  const { data, error } = await supabase
    .from('client_research')
    .select('*')
    .eq('client_id', clientId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load research: ${error.message}`);
  return data as ClientResearch | null;
}

export async function hasResearch(clientId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('client_research')
    .select('id', { count: 'exact', head: true })
    .eq('client_id', clientId)
    .eq('status', 'completed');

  if (error) return false;
  return (count ?? 0) > 0;
}

export async function markResearchRunning(
  clientId: string,
  companyName: string
): Promise<void> {
  await supabase
    .from('client_research')
    .upsert(
      {
        client_id: clientId,
        company_name: companyName,
        status: 'running',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'client_id' }
    );
}

export async function markResearchFailed(
  clientId: string,
  errorMessage: string
): Promise<void> {
  await supabase
    .from('client_research')
    .update({
      status: 'failed',
      error_message: errorMessage,
      updated_at: new Date().toISOString(),
    })
    .eq('client_id', clientId);
}
