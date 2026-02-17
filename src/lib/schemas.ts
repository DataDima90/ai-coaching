import { z } from 'zod';

// Input validation
export const TranscriptInputSchema = z.object({
  transcript: z
    .string()
    .min(100, 'Transcript must be at least 100 characters. Paste a complete interview transcript.')
    .max(100000, 'Transcript exceeds 100,000 character limit. Please shorten it.'),
});

// Output validation -- matches ExtractionResult type
export const PainPointSchema = z.object({
  title: z.string(),
  description: z.string(),
  severity: z.enum(['high', 'medium', 'low']),
  quote: z.string().optional(),
});

export const ProcessSchema = z.object({
  name: z.string(),
  description: z.string(),
  steps: z.array(z.string()),
  inefficiencies: z.array(z.string()),
});

export const OpportunitySchema = z.object({
  title: z.string(),
  description: z.string(),
  impact: z.enum(['high', 'medium', 'low']),
  relatedPainPoints: z.array(z.string()),
});

export const ExtractionResultSchema = z.object({
  painPoints: z.array(PainPointSchema),
  processes: z.array(ProcessSchema),
  opportunities: z.array(OpportunitySchema),
  summary: z.string(),
});

// Type inference from schemas (should match manual types in insights.ts)
export type TranscriptInput = z.infer<typeof TranscriptInputSchema>;

// --- Phase 2: Use Case Generation ---

export const UseCaseSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  problemStatement: z.string().min(1),
  aiApproach: z.string().min(1),
  expectedBenefit: z.string().min(1),
  sourcePainPoints: z.array(z.string()),
  sourceProcesses: z.array(z.string()),
  sourceOpportunities: z.array(z.string()),
});

export const UseCaseGenerationResultSchema = z.object({
  useCases: z.array(UseCaseSchema).min(3),
});

// --- Phase 2: Evaluation ---

export const DimensionScoreSchema = z.object({
  score: z.number().min(1).max(10),
  confidence: z.enum(['high', 'medium', 'low']),
  rationale: z.string().min(1),
});

export const UseCaseEvaluationSchema = z.object({
  useCaseId: z.string().min(1),
  feasibility: DimensionScoreSchema,
  businessImpact: DimensionScoreSchema,
  technicalComplexity: DimensionScoreSchema,
  openQuestions: z.array(z.string()),
  risks: z.array(z.string()),
});

export const EvaluationResultSchema = z.object({
  evaluations: z.array(UseCaseEvaluationSchema).min(1, 'At least one evaluation is required'),
});

// --- Phase 2: Ranking ---

export const RankedUseCaseResultSchema = z.object({
  rank: z.number().min(1),
  useCaseId: z.string().min(1),
  isTopFive: z.boolean(),
  rankingRationale: z.string().min(1),
  compositeScore: z.number().min(0),
});

export const RankingResultSchema = z.object({
  rankedUseCases: z.array(RankedUseCaseResultSchema).min(1),
  methodology: z.string().min(1),
  clientPriorities: z.array(z.string()),
  scoringBreakdown: z.object({
    feasibilityWeight: z.number().min(0),
    businessImpactWeight: z.number().min(0),
    technicalComplexityWeight: z.number().min(0),
  }),
});

// --- Phase 6: Strategic Synthesis ---

export const InsightConnectionSchema = z.object({
  painPointTitle: z.string().min(1),
  processName: z.string().min(1),
  relationship: z.string().min(1),
  severity: z.enum(['critical', 'significant', 'minor']),
});

export const ThemePainPointSchema = z.object({
  title: z.string().min(1),
  severity: z.enum(['high', 'medium', 'low']),
  businessImpact: z.string().min(1),
});

export const ThemeProcessSchema = z.object({
  name: z.string().min(1),
  howAffected: z.string().min(1),
});

export const ThemeOpportunitySchema = z.object({
  title: z.string().min(1),
  potentialValue: z.string().min(1),
});

export const StrategicThemeSchema = z.object({
  theme: z.string().min(1),
  priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  executiveSummary: z.string().min(1),
  painPoints: z.array(ThemePainPointSchema),
  affectedProcesses: z.array(ThemeProcessSchema),
  opportunities: z.array(ThemeOpportunitySchema),
  soWhat: z.string().min(1),
  recommendation: z.string().min(1),
});

export const StrategicSynthesisSchema = z.object({
  themes: z.array(StrategicThemeSchema).min(2).max(5),
  executiveBrief: z.string().min(1),
  keyFindings: z.array(z.string().min(1)).min(3),
  connectionMatrix: z.array(InsightConnectionSchema).min(1),
});

// --- Phase v3: PRISM Combined (Evaluate + Rank) ---

export const EvaluatedAndRankedUseCaseSchema = z.object({
  useCaseId: z.string().min(1),
  feasibility: DimensionScoreSchema,
  businessImpact: DimensionScoreSchema,
  technicalComplexity: DimensionScoreSchema,
  openQuestions: z.array(z.string()),
  risks: z.array(z.string()),
  rank: z.number().min(1),
  isTopFive: z.boolean(),
  compositeScore: z.number().min(0),
  rankingRationale: z.string().min(1),
});

export const PrismCombinedResultSchema = z.object({
  evaluatedAndRankedUseCases: z.array(EvaluatedAndRankedUseCaseSchema).min(1),
  methodology: z.string().min(1),
  clientPriorities: z.array(z.string()),
  scoringBreakdown: z.object({
    feasibilityWeight: z.number().min(0),
    businessImpactWeight: z.number().min(0),
    technicalComplexityWeight: z.number().min(0),
  }),
});

// --- VEGA: Company Research ---

const ResearchConfidenceSchema = z.enum(['high', 'medium', 'low']);

const CompanyProfileFactsSchema = z.object({
  size: z.string().nullable(),
  founded: z.string().nullable(),
  headquarters: z.string().nullable(),
  revenueClass: z.string().nullable(),
});

const SourceUrlsSchema = z.array(z.string()).optional().default([]);

const CompanyProfileDimensionSchema = z.object({
  content: z.string().min(1),
  confidence: ResearchConfidenceSchema,
  keyFacts: CompanyProfileFactsSchema,
  sourceUrls: SourceUrlsSchema,
});

const IndustryAnalysisDimensionSchema = z.object({
  content: z.string().min(1),
  confidence: ResearchConfidenceSchema,
  classification: z.string().min(1),
  marketTrends: z.array(z.string()),
  growthDrivers: z.array(z.string()),
  sourceUrls: SourceUrlsSchema,
});

const CompetitiveLandscapeDimensionSchema = z.object({
  content: z.string().min(1),
  confidence: ResearchConfidenceSchema,
  keyCompetitors: z.array(z.string()),
  marketPosition: z.string().min(1),
  sourceUrls: SourceUrlsSchema,
});

const TechnologyDigitalizationDimensionSchema = z.object({
  content: z.string().min(1),
  confidence: ResearchConfidenceSchema,
  knownTechnologies: z.array(z.string()),
  digitalMaturityEstimate: z.string().min(1),
  sourceUrls: SourceUrlsSchema,
});

const RegulatoryEnvironmentDimensionSchema = z.object({
  content: z.string().min(1),
  confidence: ResearchConfidenceSchema,
  relevantRegulations: z.array(z.string()),
  complianceAreas: z.array(z.string()),
  sourceUrls: SourceUrlsSchema,
});

const StrategicChallengesDimensionSchema = z.object({
  content: z.string().min(1),
  confidence: ResearchConfidenceSchema,
  disruptionRisks: z.array(z.string()),
  industryChallenges: z.array(z.string()),
  sourceUrls: SourceUrlsSchema,
});

const AiReadinessPotentialDimensionSchema = z.object({
  content: z.string().min(1),
  confidence: ResearchConfidenceSchema,
  maturityLevel: z.string().min(1),
  adoptionBenchmarks: z.array(z.string()),
  relevantAiUseCases: z.array(z.string()),
  sourceUrls: SourceUrlsSchema,
});

export const ResearchDimensionsSchema = z.object({
  companyProfile: CompanyProfileDimensionSchema,
  industryAnalysis: IndustryAnalysisDimensionSchema,
  competitiveLandscape: CompetitiveLandscapeDimensionSchema,
  technologyDigitalization: TechnologyDigitalizationDimensionSchema,
  regulatoryEnvironment: RegulatoryEnvironmentDimensionSchema,
  strategicChallenges: StrategicChallengesDimensionSchema,
  aiReadinessPotential: AiReadinessPotentialDimensionSchema,
});

export const ClientResearchResultSchema = z.object({
  detectedIndustry: z.string().min(1),
  overallSummary: z.string().min(1),
  overallConfidence: ResearchConfidenceSchema,
  keyHighlights: z.array(z.string()).default([]),
  dimensions: ResearchDimensionsSchema,
});

// --- Ausgangslage: SCOUT v2 Extraction Output ---

const AusganglageDimensionKeySchema = z.enum([
  'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
  'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
]);

const FindingSeveritySchema = z.enum(['critical', 'high', 'medium', 'low']);

export const CitationInputSchema = z.object({
  quote: z.string().min(1),
  speaker: z.string().nullable(),
  position_label: z.string().nullable(),
  position_index: z.number().nullable(),
});

export const ExtractedFindingSchema = z.object({
  dimension: AusganglageDimensionKeySchema,
  title: z.string().min(1),
  description: z.string().min(1),
  severity: FindingSeveritySchema.nullable(),
  tags: z.array(z.string()),
  citations: z.array(CitationInputSchema).min(1),
  match_hint: z.string().nullable(),
});

export const IdentifiedSpeakerSchema = z.object({
  name: z.string().min(1),
  role: z.string().nullable(),
  department: z.string().nullable(),
});

export const AusgangslageExtractionResultSchema = z.object({
  findings: z.array(ExtractedFindingSchema).min(1),
  source_summary: z.string().min(1),
  identified_speakers: z.array(IdentifiedSpeakerSchema).default([]),
});

// --- Checkpoint validation for resume/retry requests ---

const UseCaseObjectSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  problemStatement: z.string(),
  aiApproach: z.string(),
  expectedBenefit: z.string(),
  sourcePainPoints: z.array(z.string()),
  sourceProcesses: z.array(z.string()),
  sourceOpportunities: z.array(z.string()),
});

export const CompletedStagesSchema = z.object({
  extraction: ExtractionResultSchema.optional(),
  useCases: z.array(UseCaseObjectSchema).optional(),
  evaluatedUseCases: z.array(z.object({
    useCase: UseCaseObjectSchema,
    evaluation: UseCaseEvaluationSchema,
  })).optional(),
  ranking: z.object({
    rankedUseCases: z.array(z.object({
      rank: z.number(),
      useCase: UseCaseObjectSchema,
      evaluation: UseCaseEvaluationSchema,
      isTopFive: z.boolean(),
      rankingRationale: z.string(),
      compositeScore: z.number(),
    })),
    methodology: z.string(),
    clientPriorities: z.array(z.string()),
    scoringBreakdown: z.object({
      feasibilityWeight: z.number().min(0),
      businessImpactWeight: z.number().min(0),
      technicalComplexityWeight: z.number().min(0),
    }),
  }).optional(),
}).optional();
