/**
 * Query tools for the AI Coordinator
 * These tools allow the agent to autonomously query data from normalized SQL tables
 * instead of receiving all data in the system prompt.
 *
 * UNIFIED MODE: All tools can resolve clients by name OR id, enabling
 * cross-client queries from any page (e.g., "Pain Points von Volkswagen" from Dashboard).
 */

import { supabase } from '@/lib/db/supabase';
import {
  ClientStatus,
  UseCaseWithDetails,
  ClientOverview,
  PainPointRow,
  PainPointFilters,
  UseCaseFilters,
  DashboardFilters,
} from '@/types/normalized';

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
      error: `Mehrere Clients gefunden fuer "${clientNameOrId}". Bitte genauer angeben.`,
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
// Query Client Status
// =============================================================================

export interface QueryClientStatusResult {
  success: boolean;
  data?: ClientStatus;
  error?: string;
}

/**
 * Query the pipeline status for a specific client
 * Returns counts of pain points, use cases, evaluations, rankings
 */
export async function queryClientStatus(clientId: string): Promise<QueryClientStatusResult> {
  try {
    const { data, error } = await supabase
      .from('client_pipeline_status')
      .select('*')
      .eq('client_id', clientId)
      .single();

    if (error) {
      // If view doesn't return data, client may not exist
      if (error.code === 'PGRST116') {
        return { success: false, error: `Client ${clientId} not found` };
      }
      return { success: false, error: error.message };
    }

    return { success: true, data: data as ClientStatus };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error querying client status',
    };
  }
}

// =============================================================================
// Query Pain Points
// =============================================================================

export interface QueryPainPointsResult {
  success: boolean;
  data?: PainPointRow[];
  count?: number;
  error?: string;
}

/**
 * Query pain points for a client with optional filters
 */
export async function queryPainPoints(
  clientId: string,
  filters?: PainPointFilters
): Promise<QueryPainPointsResult> {
  try {
    // First get the extraction ID for this client
    const { data: extraction, error: extError } = await supabase
      .from('extractions')
      .select('id')
      .eq('client_id', clientId)
      .maybeSingle();

    if (extError) {
      return { success: false, error: extError.message };
    }

    if (!extraction) {
      return {
        success: true,
        data: [],
        count: 0,
      };
    }

    // Query pain points
    let query = supabase
      .from('pain_points')
      .select('*')
      .eq('extraction_id', extraction.id)
      .order('sort_order');

    if (filters?.severity) {
      query = query.eq('severity', filters.severity);
    }

    if (filters?.limit) {
      query = query.limit(filters.limit);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: (data || []) as PainPointRow[],
      count: (data || []).length,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error querying pain points',
    };
  }
}

// =============================================================================
// Query Use Cases
// =============================================================================

export interface QueryUseCasesResult {
  success: boolean;
  data?: UseCaseWithDetails[];
  count?: number;
  error?: string;
}

/**
 * Query use cases for a client with optional filters
 * Returns use cases with their evaluations and rankings (if available)
 */
export async function queryUseCases(
  clientId: string,
  filters?: UseCaseFilters
): Promise<QueryUseCasesResult> {
  try {
    let query = supabase
      .from('use_cases_with_details')
      .select('*')
      .eq('client_id', clientId);

    if (filters?.topFiveOnly) {
      query = query.eq('is_top_five', true);
    }

    if (filters?.minFeasibility) {
      query = query.gte('feasibility_score', filters.minFeasibility);
    }

    if (filters?.minBusinessImpact) {
      query = query.gte('business_impact_score', filters.minBusinessImpact);
    }

    // Order by rank if available
    query = query.order('rank', { ascending: true, nullsFirst: false });

    if (filters?.limit) {
      query = query.limit(filters.limit);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: (data || []) as UseCaseWithDetails[],
      count: (data || []).length,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error querying use cases',
    };
  }
}

// =============================================================================
// Get Dashboard Overview
// =============================================================================

export interface GetDashboardOverviewResult {
  success: boolean;
  data?: ClientOverview[];
  count?: number;
  error?: string;
}

/**
 * Get an overview of all clients for the dashboard
 * Returns pipeline status for each client
 */
export async function getDashboardOverview(
  filters?: DashboardFilters
): Promise<GetDashboardOverviewResult> {
  try {
    let query = supabase
      .from('client_pipeline_status')
      .select('*')
      .order('client_name');

    if (filters?.activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;

    if (error) {
      return { success: false, error: error.message };
    }

    // Transform to ClientOverview format
    const overview: ClientOverview[] = (data || []).map((row) => ({
      client_id: row.client_id,
      client_name: row.client_name,
      industry: row.industry,
      current_milestone: row.current_milestone,
      is_active: row.is_active,
      has_extraction: row.extraction_id !== null,
      has_use_cases: row.use_case_count > 0,
      has_evaluations: row.evaluated_count > 0,
      has_rankings: row.ranked_count > 0,
      pain_point_count: Number(row.pain_point_count) || 0,
      use_case_count: Number(row.use_case_count) || 0,
      top_five_count: Math.min(5, Number(row.ranked_count) || 0),
      updated_at: null, // Could be added with a join to pipeline_results
    }));

    return {
      success: true,
      data: overview,
      count: overview.length,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error getting dashboard overview',
    };
  }
}

// =============================================================================
// Query Processes (bonus utility)
// =============================================================================

export interface QueryProcessesResult {
  success: boolean;
  data?: Array<{
    id: string;
    name: string;
    description: string;
    steps: string[];
    inefficiencies: string[];
  }>;
  count?: number;
  error?: string;
}

/**
 * Query processes for a client
 */
export async function queryProcesses(clientId: string): Promise<QueryProcessesResult> {
  try {
    const { data: extraction } = await supabase
      .from('extractions')
      .select('id')
      .eq('client_id', clientId)
      .maybeSingle();

    if (!extraction) {
      return { success: true, data: [], count: 0 };
    }

    const { data, error } = await supabase
      .from('processes')
      .select('id, name, description, steps, inefficiencies')
      .eq('extraction_id', extraction.id)
      .order('sort_order');

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: data || [],
      count: (data || []).length,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error querying processes',
    };
  }
}

// =============================================================================
// Query Opportunities (bonus utility)
// =============================================================================

export interface QueryOpportunitiesResult {
  success: boolean;
  data?: Array<{
    id: string;
    title: string;
    description: string;
    impact: 'high' | 'medium' | 'low';
    related_pain_points: string[];
  }>;
  count?: number;
  error?: string;
}

/**
 * Query opportunities for a client
 */
export async function queryOpportunities(clientId: string): Promise<QueryOpportunitiesResult> {
  try {
    const { data: extraction } = await supabase
      .from('extractions')
      .select('id')
      .eq('client_id', clientId)
      .maybeSingle();

    if (!extraction) {
      return { success: true, data: [], count: 0 };
    }

    const { data, error } = await supabase
      .from('opportunities')
      .select('id, title, description, impact, related_pain_points')
      .eq('extraction_id', extraction.id)
      .order('sort_order');

    if (error) {
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: data || [],
      count: (data || []).length,
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error querying opportunities',
    };
  }
}

// =============================================================================
// UNIFIED Query Functions (with client name resolution)
// =============================================================================
// These functions accept either a clientId OR a clientName and resolve accordingly.
// Used by the unified chat route to enable cross-client queries.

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
async function resolveClientFromOptions(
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
  return { success: false, error: 'Kein Client angegeben. Bitte gib einen Client-Namen an (z.B. "Pain Points von Volkswagen").' };
}

/**
 * Unified query for client status - works with client name or ID
 */
export async function unifiedQueryClientStatus(
  options: UnifiedQueryOptions
): Promise<QueryClientStatusResult & { clientName?: string }> {
  const resolved = await resolveClientFromOptions(options);
  if (!resolved.success) {
    return { success: false, error: resolved.error };
  }

  const result = await queryClientStatus(resolved.resolved.clientId);
  return { ...result, clientName: resolved.resolved.clientName };
}

/**
 * Unified query for pain points - works with client name or ID
 */
export async function unifiedQueryPainPoints(
  options: UnifiedQueryOptions,
  filters?: PainPointFilters
): Promise<QueryPainPointsResult & { clientName?: string }> {
  const resolved = await resolveClientFromOptions(options);
  if (!resolved.success) {
    return { success: false, error: resolved.error };
  }

  const result = await queryPainPoints(resolved.resolved.clientId, filters);
  return { ...result, clientName: resolved.resolved.clientName };
}

/**
 * Unified query for use cases - works with client name or ID
 */
export async function unifiedQueryUseCases(
  options: UnifiedQueryOptions,
  filters?: UseCaseFilters
): Promise<QueryUseCasesResult & { clientName?: string }> {
  const resolved = await resolveClientFromOptions(options);
  if (!resolved.success) {
    return { success: false, error: resolved.error };
  }

  const result = await queryUseCases(resolved.resolved.clientId, filters);
  return { ...result, clientName: resolved.resolved.clientName };
}

/**
 * Unified query for processes - works with client name or ID
 */
export async function unifiedQueryProcesses(
  options: UnifiedQueryOptions
): Promise<QueryProcessesResult & { clientName?: string }> {
  const resolved = await resolveClientFromOptions(options);
  if (!resolved.success) {
    return { success: false, error: resolved.error };
  }

  const result = await queryProcesses(resolved.resolved.clientId);
  return { ...result, clientName: resolved.resolved.clientName };
}

/**
 * Unified query for opportunities - works with client name or ID
 */
export async function unifiedQueryOpportunities(
  options: UnifiedQueryOptions
): Promise<QueryOpportunitiesResult & { clientName?: string }> {
  const resolved = await resolveClientFromOptions(options);
  if (!resolved.success) {
    return { success: false, error: resolved.error };
  }

  const result = await queryOpportunities(resolved.resolved.clientId);
  return { ...result, clientName: resolved.resolved.clientName };
}
