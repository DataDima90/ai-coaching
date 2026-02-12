/**
 * TypeScript types for normalized SQL tables
 * These types correspond to the tables created in 20260213_normalize_pipeline_data.sql
 */

// =============================================================================
// Base Row Types (match SQL table structure)
// =============================================================================

export interface ExtractionRow {
  id: string;
  client_id: string;
  summary: string;
  created_at: string;
  updated_at: string;
}

export interface PainPointRow {
  id: string;
  extraction_id: string;
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
  quote: string | null;
  sort_order: number;
  created_at: string;
}

export interface ProcessRow {
  id: string;
  extraction_id: string;
  name: string;
  description: string;
  steps: string[];
  inefficiencies: string[];
  sort_order: number;
  created_at: string;
}

export interface OpportunityRow {
  id: string;
  extraction_id: string;
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  related_pain_points: string[];
  sort_order: number;
  created_at: string;
}

export interface ClientUseCaseRow {
  id: string;
  client_id: string;
  use_case_id: string; // Original ID like "uc-1", "uc-2"
  title: string;
  description: string;
  problem_statement: string;
  ai_approach: string;
  expected_benefit: string;
  source_pain_points: string[];
  source_processes: string[];
  source_opportunities: string[];
  sort_order: number;
  created_at: string;
}

export interface UseCaseEvaluationRow {
  id: string;
  use_case_pk: string;
  // Feasibility dimension
  feasibility_score: number;
  feasibility_confidence: 'high' | 'medium' | 'low';
  feasibility_rationale: string;
  // Business Impact dimension
  business_impact_score: number;
  business_impact_confidence: 'high' | 'medium' | 'low';
  business_impact_rationale: string;
  // Technical Complexity dimension
  technical_complexity_score: number;
  technical_complexity_rationale: string;
  // Additional fields
  open_questions: string[];
  risks: string[];
  created_at: string;
}

export interface UseCaseRankingRow {
  id: string;
  use_case_pk: string;
  rank: number;
  is_top_five: boolean;
  composite_score: number;
  ranking_rationale: string;
  created_at: string;
}

export interface ClientRankingRow {
  id: string;
  client_id: string;
  methodology: string;
  client_priorities: string[];
  feasibility_weight: number;
  business_impact_weight: number;
  technical_complexity_weight: number;
  created_at: string;
  updated_at: string;
}

// =============================================================================
// Query Result Types (for tool responses)
// =============================================================================

/**
 * Client pipeline status - returned by queryClientStatus()
 * Matches the client_pipeline_status view
 */
export interface ClientStatus {
  client_id: string;
  client_name: string;
  industry: string;
  current_milestone: string;
  is_active: boolean;
  extraction_id: string | null;
  extraction_summary: string | null;
  pain_point_count: number;
  process_count: number;
  opportunity_count: number;
  use_case_count: number;
  evaluated_count: number;
  ranked_count: number;
  has_ranking_metadata: boolean;
}

/**
 * Use case with full details - returned by queryUseCases()
 * Matches the use_cases_with_details view
 */
export interface UseCaseWithDetails {
  id: string;
  client_id: string;
  use_case_id: string;
  title: string;
  description: string;
  problem_statement: string;
  ai_approach: string;
  expected_benefit: string;
  source_pain_points: string[];
  source_processes: string[];
  source_opportunities: string[];
  // Evaluation fields (nullable - may not be evaluated yet)
  feasibility_score: number | null;
  feasibility_confidence: 'high' | 'medium' | 'low' | null;
  feasibility_rationale: string | null;
  business_impact_score: number | null;
  business_impact_confidence: 'high' | 'medium' | 'low' | null;
  business_impact_rationale: string | null;
  technical_complexity_score: number | null;
  technical_complexity_rationale: string | null;
  open_questions: string[] | null;
  risks: string[] | null;
  // Ranking fields (nullable - may not be ranked yet)
  rank: number | null;
  is_top_five: boolean | null;
  composite_score: number | null;
  ranking_rationale: string | null;
}

/**
 * Dashboard overview - aggregated client data for getDashboardOverview()
 */
export interface ClientOverview {
  client_id: string;
  client_name: string;
  industry: string;
  current_milestone: string;
  is_active: boolean;
  // Pipeline completion status
  has_extraction: boolean;
  has_use_cases: boolean;
  has_evaluations: boolean;
  has_rankings: boolean;
  // Counts
  pain_point_count: number;
  use_case_count: number;
  top_five_count: number;
  // Latest activity
  updated_at: string | null;
}

// =============================================================================
// Input Types (for CRUD operations)
// =============================================================================

export interface SaveExtractionInput {
  clientId: string;
  summary: string;
  painPoints: Array<{
    title: string;
    description: string;
    severity: 'high' | 'medium' | 'low';
    quote?: string;
  }>;
  processes: Array<{
    name: string;
    description: string;
    steps: string[];
    inefficiencies: string[];
  }>;
  opportunities: Array<{
    title: string;
    description: string;
    impact: 'high' | 'medium' | 'low';
    relatedPainPoints: string[];
  }>;
}

export interface SaveUseCasesInput {
  clientId: string;
  useCases: Array<{
    useCaseId: string; // "uc-1", "uc-2", etc.
    title: string;
    description: string;
    problemStatement: string;
    aiApproach: string;
    expectedBenefit: string;
    sourcePainPoints: string[];
    sourceProcesses: string[];
    sourceOpportunities: string[];
  }>;
}

export interface SaveEvaluationsInput {
  clientId: string;
  evaluations: Array<{
    useCaseId: string; // Reference to use_case_id in client_use_cases
    feasibilityScore: number;
    feasibilityConfidence: 'high' | 'medium' | 'low';
    feasibilityRationale: string;
    businessImpactScore: number;
    businessImpactConfidence: 'high' | 'medium' | 'low';
    businessImpactRationale: string;
    technicalComplexityScore: number;
    technicalComplexityRationale: string;
    openQuestions: string[];
    risks: string[];
  }>;
}

export interface SaveRankingsInput {
  clientId: string;
  methodology: string;
  clientPriorities: string[];
  scoringBreakdown: {
    feasibilityWeight: number;
    businessImpactWeight: number;
    technicalComplexityWeight: number;
  };
  rankings: Array<{
    useCaseId: string;
    rank: number;
    isTopFive: boolean;
    compositeScore: number;
    rankingRationale: string;
  }>;
}

// =============================================================================
// Query Filter Types
// =============================================================================

export interface PainPointFilters {
  severity?: 'high' | 'medium' | 'low';
  limit?: number;
}

export interface UseCaseFilters {
  topFiveOnly?: boolean;
  minFeasibility?: number;
  minBusinessImpact?: number;
  limit?: number;
}

export interface DashboardFilters {
  activeOnly?: boolean;
}
