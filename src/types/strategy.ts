// COMPASS v2 (Strategist) output — UI label: "Strategie"
// KI-Strategie-Fahrplan: Standort → Voraussetzungen → Vision → Handlungsstränge → Top 5 → Matrix → Reifegradpfade
// Builds on ATLAS Gesamtbild → produces actionable KI strategy for DACH Mittelstand

import type { AusganglageDimensionKey } from '@/types/ausgangslage';

// ── Shared Enums (v2) ────────────────────────────────────

export type ActionFieldPriority = 'P1' | 'P2' | 'P3';
export type RiskLevel = 'low' | 'medium' | 'high';
export type StrategyConfidence = 'high' | 'medium' | 'low';
export type LinkDirection = 'finding_to_measure' | 'measure_to_finding';
export type RepositioningVerdict = 'optimization_sufficient' | 'repositioning_recommended' | 'insufficient_data';

// v2: KI-specific positioning (replaces cost_leadership/differentiation)
export type KiPositioning = 'augmentation' | 'automation' | 'innovation' | 'enablement';

// v2: KI technology types — different prerequisites per type
export type KiType = 'genai' | 'agents' | 'ml' | 'cv' | 'rpa_automation' | 'predictive';

// v2: Measure categories — more granular than v1 MeasureType
export type MeasureCategory =
  | 'fundament'
  | 'governance'
  | 'kompetenz'
  | 'prozessverbesserung'
  | 'ki_pilot'
  | 'ki_skalierung'
  | 'ki_innovation';

// v2: Reversibility rating (Taleb antifragility)
export type Reversibility = 'reversible' | 'partially_reversible' | 'irreversible';

// v2: Maturity band (derived from ATLAS maturity_profile avg)
export type MaturityBand = 'low' | 'medium' | 'high';

// v2: Competitive gap vs. industry benchmark
export type CompetitiveGap = 'behind' | 'par' | 'ahead';

// v2: Maturity-based scenario types (replaces budget-based efficiency/balance/transformation)
export type MaturityScenarioType = 'foundation' | 'advancement' | 'leadership';

// ── Legacy Enums (backward compat — still used in v1 strategies) ──

export type MeasureType = 'ai_use_case' | 'enabler' | 'organisational';
export type RecommendationType = 'sustaining' | 'disruptive';
export type ScenarioType = 'efficiency' | 'balance' | 'transformation';
export type StrategyPositioning = 'cost_leadership' | 'differentiation';

// ── Section 0: KI-Strategie-These (v2) ──────────────────

export interface StrategicThesis {
  kernaussage: string;                  // KI-specific strategic thesis (German, 3-5 sentences)
  kernhebel: string;                    // The main KI lever
  priorisierung: string;               // Why this priority order

  // v2: Business goal → KI role → KI positioning (Drucker: outside-in)
  geschaeftsziel: string;               // The business goal KI serves (NOT a KI goal)
  ki_rolle: string;                     // How KI enables this business goal
  ki_positioning: KiPositioning;        // Primary KI positioning focus
  ki_positioning_rationale: string;     // Why this KI positioning

  confidence: StrategyConfidence;

  // Legacy (v1) — kept for backward compat, optional in v2
  positioning?: StrategyPositioning;
  positioning_rationale?: string;
  jobs_to_be_done?: string;
}

// ── Section 1: KI-Zielbild ──────────────────────────────

export interface StrategicVision {
  strategic_direction: string;          // KI-specific direction (not general company vision)
  measurable_goal: {
    description: string;
    timeline: string;
  };
  stop_doing: string[];                 // What the company should STOP doing

  // v2: Maturity progression target
  reifegrad_von?: string;               // Current average maturity (e.g. "2.0")
  reifegrad_ziel?: string;              // Target maturity (e.g. "3.0")
  reifegrad_timeline?: string;          // Timeline for maturity jump
}

// ── Section 2: KI-Handlungsstränge ──────────────────────

export interface ActionFieldDetail {
  executive_summary: string;
  measures: MeasureResult[];
  risk_asymmetry: {
    downside: string;
    upside: string;
  };
  stop_doing: string[];
  open_questions: string[];
}

export interface MeasureResult {
  title: string;
  description: string;
  measure_type: MeasureType;            // Legacy v1 type (kept for backward compat)
  confidence: StrategyConfidence;
  data_basis: string | null;
  linked_finding_ids: string[];

  // v2: More granular categorization + KI type tag
  measure_category?: MeasureCategory;
  ki_type?: KiType | null;              // null for non-KI measures (e.g. governance, kompetenz)
}

export interface ActionFieldResult {
  title: string;
  so_what: string;
  priority: ActionFieldPriority;
  dependencies: string[];               // Titles of other fields this depends on
  linked_leverage_point_ids: string[];
  linked_finding_ids: string[];
  detail: ActionFieldDetail;

  // v2: Dimensional anchoring (red thread across all 8 dimensions)
  addressed_dimensions?: AusganglageDimensionKey[];
  motto?: string;                       // Catchy name (e.g. "Ordnung schaffen" instead of "Datenqualität")
}

// ── Legacy: Flywheel (v1 — kept for backward compat) ────

export interface FlywheelStep {
  label: string;
  description: string;
  feeds_into: string;
}

export interface StrategyFlywheel {
  title: string;
  steps: FlywheelStep[];
  closing_logic: string;
}

// ── Section 3: Top 5 KI-Initiativen ─────────────────────

export interface TopRecommendation {
  rank: number;
  title: string;
  description: string;
  rationale: string;
  confidence_band: StrategyConfidence;
  quick_win: boolean;
  customer_impact: string;              // "Das bedeutet für Sie: ..." — daily work change
  trade_offs: string;
  linked_action_field_index: number;    // Index into action_fields array

  // v2: KI-specific fields
  ki_type?: KiType;                     // Which KI technology type
  reversibility?: Reversibility;        // How reversible is this initiative?
  kill_criteria?: string;               // When to abort (Taleb antifragility)
  prerequisites?: string[];             // What must be in place first
  addresses_expectation?: string;       // Which customer expectation this addresses

  // Legacy (v1) — kept for backward compat, optional in v2
  type?: RecommendationType;            // sustaining/disruptive
  flywheel_logic?: string;              // Which flywheel step (v1 only)
}

// ── Section 4: Connection Matrix ────────────────────────

export interface PainPointMeasureLink {
  finding_id: string;
  finding_title: string;
  measure_titles: string[];
  direction: LinkDirection;
}

export interface StrategicRisk {
  title: string;
  description: string;
  likelihood: RiskLevel;
  impact: RiskLevel;
  mitigation: string;
}

export interface ConnectionMatrix {
  pain_point_measure_links: PainPointMeasureLink[];
  strategic_risks: StrategicRisk[];
  antifragility_measures: string[];
}

// ── Section 5: Reifegradpfade (v2) ─────────────────────

export interface Scenario {
  name: string;
  description: string;
  risk_level: RiskLevel;
  expected_roi: string;
  timeline: string;
  recommended_for: string;
  action_field_subset: string[];        // Titles of action fields in this scenario

  // v2: Maturity-based progression (replaces budget-based)
  maturity_scenario?: MaturityScenarioType;   // foundation / advancement / leadership
  maturity_from?: string;               // Starting maturity level
  maturity_to?: string;                 // Target maturity level
  gate_criteria?: string[];             // When is this stage reached?

  // Legacy (v1) — kept for backward compat
  type: ScenarioType;                   // efficiency / balance / transformation
}

// ── Section 5b: Contingency Scenarios (what-if) ─────────

export interface ContingencyScenario {
  trigger: string;                      // "Was wenn..." — the triggering event
  description: string;
  likelihood: RiskLevel;
  impact: RiskLevel;
  pivot_plan: string;                   // What do we do instead?
  affected_action_fields: string[];
}

// ── Repositioning Pre-Check ─────────────────────────────

export interface RepositioningCheckQuestion {
  answer: boolean;
  evidence: string;
}

export interface RepositioningCheck {
  competitor_convergence: RepositioningCheckQuestion;
  disruption_signals: RepositioningCheckQuestion;
  business_model_sustainable: RepositioningCheckQuestion;
  unserved_markets: RepositioningCheckQuestion;
  verdict: RepositioningVerdict;
  verdict_rationale: string;
}

// ── v2: Maturity Assessment (Standortbestimmung) ────────

export interface MaturityAssessment {
  maturity_band: MaturityBand;          // LOW / MEDIUM / HIGH
  average_level: number;                // e.g. 2.1
  bottleneck_dimensions: string[];      // Weakest dimensions
  strength_dimensions: string[];        // Strongest dimensions
  phase_0_required: boolean;            // Are prerequisites needed?
  kernaussage: string;                  // "Here you stand — and THIS is the bottleneck for KI"
}

// ── v2: Phase 0 Prerequisites ───────────────────────────

export interface Phase0Prerequisite {
  dimension: string;                    // Which dimension needs work
  current_level: number;                // Current maturity level
  required_actions: string[];           // What must happen before KI projects
  ki_types_blocked: KiType[];           // Which KI types are blocked until this is resolved
}

// ── v2: Competitive Gap Assessment ──────────────────────

export interface CompetitiveGapAssessment {
  gap: CompetitiveGap;                  // behind / par / ahead
  branchenschnitt: string;              // Industry average (e.g. "Level 2.5")
  eigener_schnitt: string;              // Own average (e.g. "Level 1.8")
  dringlichkeit: string;               // What the gap means (German, 1-2 sentences)
}

// ── Full LLM Result (what COMPASS v2 produces) ─────────

export interface CompassStrategyResult {
  thesis: StrategicThesis;
  vision: StrategicVision;
  action_fields: ActionFieldResult[];
  top5: TopRecommendation[];
  connection_matrix: ConnectionMatrix;
  scenarios: Scenario[];                    // 3 maturity-based progression paths
  contingency_scenarios: ContingencyScenario[];

  // v2: New top-level sections
  maturity_assessment?: MaturityAssessment;
  prerequisites?: Phase0Prerequisite[];
  competitive_gap?: CompetitiveGapAssessment;

  // Pre-gate results (added at runtime)
  repositioning_check?: RepositioningCheck;

  // Legacy (v1) — null for v2 strategies
  flywheel?: StrategyFlywheel | null;

  // Meta
  confidence: StrategyConfidence;
  methodology_note: string;
}

// ── DB Row Types ────────────────────────────────────────

export interface StrategyResult {
  id: string;
  client_id: string;
  thesis: StrategicThesis;
  vision: StrategicVision;
  flywheel: StrategyFlywheel | null;
  top5: TopRecommendation[];
  connection_matrix: ConnectionMatrix;
  scenarios: Scenario[];
  contingency_scenarios: ContingencyScenario[] | null;
  repositioning_check: RepositioningCheck | null;
  maturity_assessment: MaturityAssessment | null;
  prerequisites: Phase0Prerequisite[] | null;
  competitive_gap: CompetitiveGapAssessment | null;
  confidence: StrategyConfidence;
  methodology_note: string | null;
  created_by: string;
  updated_by: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface ActionField {
  id: string;
  strategy_id: string;
  title: string;
  so_what: string;
  priority: ActionFieldPriority;
  dependencies: string[];
  linked_leverage_point_ids: string[];
  linked_finding_ids: string[];
  detail: ActionFieldDetail;
  consultant_note: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ActionFieldMeasure {
  id: string;
  action_field_id: string;
  title: string;
  description: string;
  measure_type: MeasureType;
  confidence: StrategyConfidence;
  data_basis: string | null;
  linked_finding_ids: string[];
  sort_order: number;
  created_at: string;
}

// ── Full Loaded Strategy (with all children) ────────────

export interface ActionFieldWithMeasures extends ActionField {
  measures: ActionFieldMeasure[];
}

export interface FullStrategyResult extends StrategyResult {
  action_fields: ActionFieldWithMeasures[];
}

// ══════════════════════════════════════════════════════════════
// COMPASS v3 — 4-Bewegungen KI-Strategie
// "These → Logik → Initiativen → Konfidenz"
// All v2 types remain above for backward compatibility.
// v3 is activated when strategy_results.version >= 3.
// ══════════════════════════════════════════════════════════════

// ── Bewegung 1: THESE ────────────────────────────────────────

export interface ViaNegativa {
  what_not: string;                      // "Wir empfehlen NICHT..."
  why_not: string;                       // "...weil..." (German, 1-2 sentences)
}

export interface StrategicTheseV3 {
  central_thesis: string;                // DER eine mutige Satz (Post-It-Test)
  geschaeftsziel: string;                // Business goal KI serves
  ki_rolle: string;                      // How KI enables the business goal
  ki_positioning: KiPositioning;         // Primary KI positioning focus
  ki_positioning_rationale: string;      // Why this KI positioning
  via_negativa: ViaNegativa[];           // 2-4 things we do NOT recommend
  contrast: string;                      // "Statt X empfehlen wir Y, weil..." (German)
  confidence: StrategyConfidence;
}

// ── Bewegung 2: LOGIK ────────────────────────────────────────

export interface StrategicLogikV3 {
  competitive_context: string;           // Where do competitors stand? What if NOT acting?
  value_chain_lever: string;             // WHERE in the value chain does KI unlock value?
  strategic_fit: string;                 // Why does this fit existing strengths?
  maturity_assessment: MaturityAssessment; // Reused from v2
  competitive_gap: CompetitiveGapAssessment; // Reused from v2
}

// ── Bewegung 3: INITIATIVEN ──────────────────────────────────

export interface InitiativeAsymmetry {
  limited_downside: string;              // "Begrenzter Downside: ..."
  large_upside: string;                  // "Grosser Upside: ..."
}

export interface StrategicInitiativeV3 {
  rank: number;                          // 1-5
  title: string;
  description: string;
  rationale: string;
  ki_type: KiType;
  reversibility: Reversibility;
  kill_criteria: string;
  prerequisites: string[];               // Integrated, not separate section
  asymmetry: InitiativeAsymmetry;        // Taleb: limited downside, large upside
  customer_impact: string;               // "Das bedeutet fuer Sie: ..."
  addresses_expectation: string | null;
  confidence_band: StrategyConfidence;
  quick_win: boolean;
  linked_leverage_point_ids: string[];
  linked_finding_ids: string[];
}

export interface StrategicInitiativenV3 {
  portfolio_narrative: string;           // Why these 5 belong together
  initiatives: StrategicInitiativeV3[];  // Exactly 5
}

// ── Bewegung 4: KONFIDENZ ────────────────────────────────────

export interface InvalidationCondition {
  condition: string;                     // "Diese These ist FALSCH wenn..."
  how_to_detect: string;                 // How to detect early
}

export interface KnowledgeGapActionable {
  gap: string;                           // What we don't know
  action: string;                        // Concrete action to close the gap
  priority: 'high' | 'medium' | 'low';
}

export interface InitiativeConfidence {
  initiative_rank: number;               // 1-5
  confidence: StrategyConfidence;
  rationale: string;
}

export interface HumanReviewMarker {
  area: string;                          // Which area needs human review
  reason: string;                        // Why the AI agent hit its limits
}

export interface StrategicKonfidenzV3 {
  invalidation_conditions: InvalidationCondition[];
  knowledge_gaps_actionable: KnowledgeGapActionable[];
  initiative_confidence: InitiativeConfidence[];
  human_review_markers: HumanReviewMarker[];
  overall_confidence: StrategyConfidence;
  methodology_note: string;
}

// ── Full COMPASS v3 Result ───────────────────────────────────

export interface CompassStrategyV3Result {
  these: StrategicTheseV3;
  logik: StrategicLogikV3;
  initiativen: StrategicInitiativenV3;
  konfidenz: StrategicKonfidenzV3;

  // Pre-gate results (added at runtime, same as v2)
  repositioning_check?: RepositioningCheck;
}
