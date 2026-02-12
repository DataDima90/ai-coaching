/**
 * Query tools for the AI Coordinator
 * These tools allow the agent to autonomously query data from normalized SQL tables
 * instead of receiving all data in the system prompt.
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
