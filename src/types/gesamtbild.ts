// Strategic Overview v3 — ATLAS agent output (UI label: "Gesamtbild")
// 5-section structure: Zusammenfassung → Ist-Zustand → Dynamik → Handlungsoptionen → Lücken
// Bridges Erkenntnisse findings → Strategie tab via cross-dimensional synthesis

// ── Shared Enums ──────────────────────────────────────────

export type ImpactScope = 'einzelbereich' | 'abteilungsuebergreifend' | 'unternehmensweit';
export type Feasibility = 'hoch' | 'mittel' | 'niedrig';
export type OverviewConfidence = 'high' | 'medium' | 'low';
export type ClusterPriority = 'P1' | 'P2' | 'P3';
export type MeasureType = 'ai_use_case' | 'enabler' | 'organisational';
export type ClusterStatus = 'active' | 'archived' | 'merged';
export type AssessmentType = 'strength' | 'weakness';
export type MarketContextType = 'opportunity' | 'risk';
export type GapType = 'erkenntnisse' | 'profil' | 'perspektive';
export type LoopType = 'vicious' | 'virtuous';
export type MaturityDimension = 'strategie' | 'prozesse' | 'daten' | 'technologie' | 'organisation';
export type MaturityLevel = 1 | 2 | 3 | 4 | 5;

// ── Reasoning Chain (JSONB on result entities) ────────────

export interface ReasoningChain {
  steps: string[];               // Sequential reasoning steps
  is_loop: boolean;              // Last step feeds back into first?
  loop_type?: LoopType;          // vicious = Teufelskreis, virtuous = Aufwärtsspirale
  affected_finding_ids: string[];
  impact_scope: ImpactScope;
}

// ── 2a. Core Challenge ────────────────────────────────────

export interface CoreChallenge {
  statement: string;                    // IST-SOLL-Gap in one sentence
  elaboration: string;                  // 2-3 paragraphs
  supporting_finding_ids: string[];
  reasoning_chains: ReasoningChain[];   // Collapsible justification
}

// ── 2b. Internal Assessment ───────────────────────────────

export interface InternalAssessment {
  title: string;
  description: string;
  type: AssessmentType;
  finding_ids: string[];
}

// ── 2c. Maturity Profile ──────────────────────────────────

export interface MaturityProfileEntry {
  dimension: MaturityDimension;
  level: MaturityLevel;
  rationale: string;                    // 1 sentence justification
  benchmark?: string;                   // Industry benchmark from VEGA
  finding_ids: string[];
}

// ── 2d. Market Context ────────────────────────────────────

export interface MarketContextItem {
  title: string;
  description: string;
  type: MarketContextType;
  vega_dimension: string;               // Which VEGA dimension sourced this
}

// ── 3. Strategic Tension ──────────────────────────────────

export interface StrategicTension {
  id: string;
  overview_id: string;
  title: string;                        // "X ↔ Y"
  description: string;
  why_blocking: string;
  addresses_challenge_indices: number[]; // Which core challenges this sharpens
  finding_ids: string[];
  reasoning_chains: ReasoningChain[];
  sort_order: number;
  created_at: string;
}

// ── 4. Leverage Point ─────────────────────────────────────

export interface LeveragePoint {
  id: string;
  overview_id: string;
  title: string;
  description: string;
  multiplier_effect: string;
  feasibility: Feasibility;
  addresses_challenge_indices: number[];
  addresses_finding_ids: string[];
  reasoning_chains: ReasoningChain[];
  sort_order: number;
  created_at: string;
}

// ── 5. Knowledge Gap ──────────────────────────────────────

export interface KnowledgeGap {
  id: string;
  overview_id: string;
  gap_type: GapType;
  dimension: string;                    // Erkenntnisse dim, VEGA dim, or stakeholder level
  gap_description: string;
  recommendation: string;
  resolved: boolean;
  created_at: string;
}

// ── Opportunity Cluster (stored for Strategie tab) ────────

export interface OpportunityCluster {
  id: string;
  overview_id: string;
  title: string;
  executive_summary: string;
  so_what: string;
  priority: ClusterPriority;
  related_leverage_point_ids: string[];
  related_finding_ids: string[];
  suggested_measure_types: MeasureType[];
  sort_order: number;
  consultant_note: string | null;
  status: ClusterStatus;
  created_at: string;
  updated_at: string;
}

// ── Core Strategic Overview (DB main table) ───────────────

export interface StrategicOverview {
  id: string;
  client_id: string;
  narrative: string;
  core_challenges: CoreChallenge[];
  internal_assessment: InternalAssessment[];
  maturity_profile: MaturityProfileEntry[];
  market_context: MarketContextItem[];
  confidence: OverviewConfidence;
  methodology_note: string | null;
  created_by: string;
  updated_by: string;
  version: number;
  created_at: string;
  updated_at: string;
}

// ── Full Strategic Overview (loaded with all children) ────

export interface FullStrategicOverview extends StrategicOverview {
  strategic_tensions: StrategicTension[];
  leverage_points: LeveragePoint[];
  knowledge_gaps: KnowledgeGap[];
  opportunity_clusters: OpportunityCluster[];
}

// ── ATLAS Result v3 (what the LLM produces) ──────────────

export interface AtlasOverviewResultV3 {
  // 1. ZUSAMMENFASSUNG
  narrative: string;

  // 2. IST-ZUSTAND
  core_challenges: {
    statement: string;
    elaboration: string;
    supporting_finding_ids: string[];
    reasoning_chains: ReasoningChain[];
  }[];

  internal_assessment: {
    title: string;
    description: string;
    type: AssessmentType;
    finding_ids: string[];
  }[];

  maturity_profile: {
    dimension: MaturityDimension;
    level: MaturityLevel;
    rationale: string;
    benchmark?: string;
    finding_ids: string[];
  }[];

  market_context: {
    title: string;
    description: string;
    type: MarketContextType;
    vega_dimension: string;
  }[];

  // 3. DYNAMIK
  strategic_tensions: {
    title: string;
    description: string;
    why_blocking: string;
    addresses_challenge_indices: number[];
    finding_ids: string[];
    reasoning_chains: ReasoningChain[];
  }[];

  // 4. HANDLUNGSOPTIONEN
  leverage_points: {
    title: string;
    description: string;
    multiplier_effect: string;
    feasibility: Feasibility;
    addresses_challenge_indices: number[];
    addresses_finding_ids: string[];
    reasoning_chains: ReasoningChain[];
  }[];

  // 5. LÜCKEN
  knowledge_gaps: {
    gap_type: GapType;
    dimension: string;
    gap_description: string;
    recommendation: string;
  }[];

  // META
  confidence: OverviewConfidence;
  methodology_note: string;
}
