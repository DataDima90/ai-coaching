import { supabase } from './supabase';
import { ClientSource, ClientSourceSummary, SourceType } from '@/types/sources';

export async function saveSource(
  clientId: string,
  type: SourceType,
  name: string,
  content: string,
  metadata?: Record<string, unknown>
): Promise<ClientSource> {
  const row: Record<string, unknown> = {
    client_id: clientId,
    type,
    name,
    content,
  };
  if (metadata) row.metadata = metadata;

  const { data, error } = await supabase
    .from('client_sources')
    .insert(row)
    .select('*')
    .single();

  if (error) throw new Error(`Failed to save source: ${error.message}`);
  return data as ClientSource;
}

export async function loadSources(clientId: string): Promise<ClientSource[]> {
  const { data, error } = await supabase
    .from('client_sources')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Failed to load sources: ${error.message}`);
  return (data as ClientSource[]) ?? [];
}

/** Load sources without content for the frontend */
export async function loadSourceSummaries(clientId: string): Promise<ClientSourceSummary[]> {
  const { data, error } = await supabase
    .from('client_sources')
    .select('id, client_id, type, name, metadata, created_at')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false });

  if (error) throw new Error(`Failed to load source summaries: ${error.message}`);
  return (data as ClientSourceSummary[]) ?? [];
}

export async function getSource(id: string): Promise<ClientSource | null> {
  const { data, error } = await supabase
    .from('client_sources')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to get source: ${error.message}`);
  return data as ClientSource | null;
}

/**
 * Merges new metadata fields into an existing source's metadata (JSONB merge).
 * Existing fields are preserved; new fields are added or overwritten.
 */
export async function updateSourceMetadata(
  sourceId: string,
  newMetadata: Record<string, unknown>
): Promise<void> {
  // First read current metadata, then merge
  const { data: current, error: readError } = await supabase
    .from('client_sources')
    .select('metadata')
    .eq('id', sourceId)
    .single();

  if (readError) throw new Error(`Failed to read source metadata: ${readError.message}`);

  const merged = { ...(current?.metadata as Record<string, unknown> ?? {}), ...newMetadata };

  const { error } = await supabase
    .from('client_sources')
    .update({ metadata: merged })
    .eq('id', sourceId);

  if (error) throw new Error(`Failed to update source metadata: ${error.message}`);
}

export async function deleteSource(id: string): Promise<void> {
  const { error } = await supabase
    .from('client_sources')
    .delete()
    .eq('id', id);

  if (error) throw new Error(`Failed to delete source: ${error.message}`);
}
