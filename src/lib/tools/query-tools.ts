/**
 * Query tools for the AI Coordinator
 * These tools allow the agent to resolve clients by name or ID.
 *
 * UNIFIED MODE: All tools can resolve clients by name OR id, enabling
 * cross-client queries from any page (e.g., "Findings von Volkswagen" from Dashboard).
 */

import { supabase } from '@/lib/db/supabase';

// =============================================================================
// Client Resolution (enables cross-client queries)
// =============================================================================

export interface ClientInfo {
  id: string;
  name: string;
  industry: string | null;
}

export interface ResolveClientResult {
  success: boolean;
  client?: ClientInfo;
  suggestions?: ClientInfo[];
  error?: string;
}

/**
 * Resolve a client by name or ID
 * - If input looks like a UUID, search by ID
 * - Otherwise, fuzzy-search by name (case-insensitive, partial match)
 * - Returns suggestions if multiple matches found
 */
export async function resolveClient(
  clientNameOrId: string
): Promise<ResolveClientResult> {
  try {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientNameOrId);

    if (isUUID) {
      // Direct ID lookup
      const { data, error } = await supabase
        .from('clients')
        .select('id, name, industry')
        .eq('id', clientNameOrId)
        .single();

      if (error || !data) {
        return { success: false, error: `Client mit ID "${clientNameOrId}" nicht gefunden` };
      }
      return { success: true, client: data };
    }

    // Name-based fuzzy search (case-insensitive, partial match)
    const { data, error } = await supabase
      .from('clients')
      .select('id, name, industry')
      .ilike('name', `%${clientNameOrId}%`);

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data || data.length === 0) {
      return { success: false, error: `Kein Client mit Name "${clientNameOrId}" gefunden` };
    }

    if (data.length === 1) {
      return { success: true, client: data[0] };
    }

    // Multiple matches - check for exact match first
    const exactMatch = data.find(
      (c) => c.name.toLowerCase() === clientNameOrId.toLowerCase()
    );
    if (exactMatch) {
      return { success: true, client: exactMatch };
    }

    // Return suggestions
    return {
      success: false,
      suggestions: data.slice(0, 5),
      error: `Mehrere Clients gefunden für "${clientNameOrId}". Bitte genauer angeben.`,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error resolving client',
    };
  }
}

/**
 * List all clients (for name resolution suggestions)
 */
export async function listAllClients(): Promise<{ success: boolean; clients?: ClientInfo[]; error?: string }> {
  try {
    const { data, error } = await supabase
      .from('clients')
      .select('id, name, industry')
      .order('name');

    if (error) {
      return { success: false, error: error.message };
    }

    return { success: true, clients: data || [] };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error listing clients',
    };
  }
}

// =============================================================================
// Unified Client Resolution Helper
// =============================================================================

export interface UnifiedQueryOptions {
  /** Client name or ID to query. If omitted, uses defaultClientId */
  clientNameOrId?: string;
  /** Default client ID to use when clientNameOrId is not specified */
  defaultClientId?: string;
}

interface ResolvedClient {
  clientId: string;
  clientName: string;
}

/**
 * Helper to resolve client from options
 */
export async function resolveClientFromOptions(
  options: UnifiedQueryOptions
): Promise<{ success: true; resolved: ResolvedClient } | { success: false; error: string; suggestions?: ClientInfo[] }> {
  const { clientNameOrId, defaultClientId } = options;

  // If explicit client name/id provided, resolve it
  if (clientNameOrId) {
    const result = await resolveClient(clientNameOrId);
    if (!result.success) {
      return { success: false, error: result.error || 'Client nicht gefunden', suggestions: result.suggestions };
    }
    return { success: true, resolved: { clientId: result.client!.id, clientName: result.client!.name } };
  }

  // Use default client ID if available
  if (defaultClientId) {
    const result = await resolveClient(defaultClientId);
    if (!result.success) {
      return { success: false, error: result.error || 'Default Client nicht gefunden' };
    }
    return { success: true, resolved: { clientId: result.client!.id, clientName: result.client!.name } };
  }

  // No client specified and no default
  return { success: false, error: 'Kein Client angegeben. Bitte gib einen Client-Namen an (z.B. "Findings von Volkswagen").' };
}
