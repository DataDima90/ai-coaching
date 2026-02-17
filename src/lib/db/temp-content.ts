import { supabase } from './supabase';

/**
 * Save large content to temporary storage.
 * Returns a tempId that can be referenced later by the save_source tool.
 * Content is auto-cleaned after 1 hour.
 */
export async function saveTempContent(
  content: string,
  metadata?: Record<string, unknown>
): Promise<{ id: string }> {
  const { data, error } = await supabase
    .from('temp_content')
    .insert({ content, metadata: metadata ?? {} })
    .select('id')
    .single();

  if (error) throw new Error(`Failed to save temp content: ${error.message}`);
  return { id: data.id };
}

/**
 * Retrieve and consume temp content by ID.
 * Deletes the entry after retrieval (one-time use).
 */
export async function consumeTempContent(
  id: string
): Promise<{ content: string; metadata: Record<string, unknown> } | null> {
  const { data, error } = await supabase
    .from('temp_content')
    .select('content, metadata')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Failed to get temp content: ${error.message}`);
  if (!data) return null;

  // Delete after consumption
  await supabase.from('temp_content').delete().eq('id', id);

  return {
    content: data.content,
    metadata: (data.metadata as Record<string, unknown>) ?? {},
  };
}

/**
 * Clean up expired temp content (older than 1 hour).
 * Called opportunistically from the API route.
 */
export async function cleanupExpiredTempContent(): Promise<number> {
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from('temp_content')
    .delete()
    .lt('created_at', oneHourAgo)
    .select('id');

  if (error) {
    console.error('Failed to cleanup temp content:', error.message);
    return 0;
  }
  return data?.length ?? 0;
}
