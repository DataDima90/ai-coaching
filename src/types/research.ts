// VEGA Research Agent — Company research types

// Confidence per dimension
export type ResearchConfidence = 'high' | 'medium' | 'low';

// Research status
export type ResearchStatus = 'pending' | 'running' | 'completed' | 'failed';

// Citation source from web search
export interface ResearchSource {
  url: string;
  title: string;
  citedText?: string;
}

// ── Dimension-specific subtypes ──

export interface CompanyProfileFacts {
  size: string | null;
  founded: string | null;
  headquarters: string | null;
  revenueClass: string | null;
}

export interface ResearchDimensionBase {
  content: string;
  confidence: ResearchConfidence;
  sourceUrls?: string[];
}

export interface CompanyProfileDimension extends ResearchDimensionBase {
  keyFacts: CompanyProfileFacts;
}

export interface IndustryAnalysisDimension extends ResearchDimensionBase {
  classification: string;
  marketTrends: string[];
  growthDrivers: string[];
}

export interface CompetitiveLandscapeDimension extends ResearchDimensionBase {
  keyCompetitors: string[];
  marketPosition: string;
}

export interface TechnologyDigitalizationDimension extends ResearchDimensionBase {
  knownTechnologies: string[];
  digitalMaturityEstimate: string;
}

export interface RegulatoryEnvironmentDimension extends ResearchDimensionBase {
  relevantRegulations: string[];
  complianceAreas: string[];
}

export interface StrategicChallengesDimension extends ResearchDimensionBase {
  disruptionRisks: string[];
  industryChallenges: string[];
}

export interface AiReadinessPotentialDimension extends ResearchDimensionBase {
  maturityLevel: string;
  adoptionBenchmarks: string[];
  relevantAiUseCases: string[];
}

// Combined dimensions object
export interface ResearchDimensions {
  companyProfile: CompanyProfileDimension;
  industryAnalysis: IndustryAnalysisDimension;
  competitiveLandscape: CompetitiveLandscapeDimension;
  technologyDigitalization: TechnologyDigitalizationDimension;
  regulatoryEnvironment: RegulatoryEnvironmentDimension;
  strategicChallenges: StrategicChallengesDimension;
  aiReadinessPotential: AiReadinessPotentialDimension;
}

// Dimension keys for iteration
export type ResearchDimensionKey = keyof ResearchDimensions;

// Dimension display metadata for UI
export interface ResearchDimensionMeta {
  key: ResearchDimensionKey;
  label: string;
  iconName: string;
  color: string;
}

export const RESEARCH_DIMENSION_META: ResearchDimensionMeta[] = [
  { key: 'companyProfile', label: 'Unternehmensprofil', iconName: 'Building2', color: 'blue' },
  { key: 'industryAnalysis', label: 'Branchenanalyse', iconName: 'TrendingUp', color: 'emerald' },
  { key: 'competitiveLandscape', label: 'Wettbewerbslandschaft', iconName: 'Users', color: 'purple' },
  { key: 'technologyDigitalization', label: 'Technologie & Digitalisierung', iconName: 'Database', color: 'cyan' },
  { key: 'regulatoryEnvironment', label: 'Regulatorisches Umfeld', iconName: 'Shield', color: 'red' },
  { key: 'strategicChallenges', label: 'Strategische Herausforderungen', iconName: 'AlertTriangle', color: 'amber' },
  { key: 'aiReadinessPotential', label: 'KI-Reife & Potenzial', iconName: 'Brain', color: 'violet' },
];

// Full research result (from DB)
export interface ClientResearch {
  id: string;
  client_id: string;
  company_name: string;
  status: ResearchStatus;
  detected_industry: string | null;
  dimensions: ResearchDimensions;
  overall_summary: string | null;
  overall_confidence: ResearchConfidence | null;
  key_highlights: string[];
  agent_model: string | null;
  duration_ms: number | null;
  search_count: number | null;
  sources: ResearchSource[];
  error_message: string | null;
  created_at: string;
  updated_at: string;
}
