import { supabase } from './supabase';
import { ClientSource, SourceType } from '@/types/sources';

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

export async function getSource(id: string): Promise<ClientSource | null> {
  const { data, error } = await supabase
    .from('client_sources')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to get source: ${error.message}`);
  return data as ClientSource | null;
}
