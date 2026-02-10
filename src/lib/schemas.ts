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
  evaluations: z.array(UseCaseEvaluationSchema),
});

// --- Phase 2: Ranking ---

export const RankedUseCaseResultSchema = z.object({
  rank: z.number().min(1),
  useCaseId: z.string().min(1),
  isTopFive: z.boolean(),
  rankingRationale: z.string().min(1),
  compositeScore: z.number(),
});

export const RankingResultSchema = z.object({
  rankedUseCases: z.array(RankedUseCaseResultSchema).min(1),
  methodology: z.string().min(1),
  clientPriorities: z.array(z.string()),
  scoringBreakdown: z.object({
    feasibilityWeight: z.number(),
    businessImpactWeight: z.number(),
    technicalComplexityWeight: z.number(),
  }),
});
