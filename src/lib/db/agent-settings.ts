import { supabase } from './supabase';

/**
 * Loads all agent settings as a map of toolName -> requiresConfirmation.
 */
export async function loadAgentSettings(): Promise<Record<string, boolean>> {
  const { data, error } = await supabase
    .from('agent_settings')
    .select('tool_name, requires_confirmation');

  if (error) throw new Error(`Failed to load agent settings: ${error.message}`);

  const settings: Record<string, boolean> = {};
  for (const row of data ?? []) {
    settings[row.tool_name] = row.requires_confirmation;
  }
  return settings;
}

/**
 * Updates the requires_confirmation flag for a single tool.
 */
export async function updateAgentSetting(
  toolName: string,
  requiresConfirmation: boolean
): Promise<void> {
  const { error } = await supabase
    .from('agent_settings')
    .update({ requires_confirmation: requiresConfirmation, updated_at: new Date().toISOString() })
    .eq('tool_name', toolName);

  if (error) throw new Error(`Failed to update agent setting: ${error.message}`);
}
