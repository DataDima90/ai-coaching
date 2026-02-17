import { z } from 'zod';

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

// --- Ausgangslage: SCOUT v3 Extraction Output ---

const AusganglageDimensionKeySchema = z.enum([
  'strategie', 'prozesse', 'daten', 'technologie', 'organisation',
  'schmerzpunkte', 'erwartungen', 'rahmenbedingungen',
]);

const FindingSeveritySchema = z.enum(['critical', 'high', 'medium', 'low']);
const StakeholderLevelSchema = z.enum(['operativ', 'management', 'c-level', 'querschnitt']);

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
  // Facets (v3)
  affected_departments: z.array(z.string()).default([]),
  affected_processes: z.array(z.string()).default([]),
  stakeholder_level: StakeholderLevelSchema,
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

// --- SENTINEL: Verification Output ---

export const FindingVerificationSchema = z.object({
  finding_title: z.string().min(1),
  finding_dimension: AusganglageDimensionKeySchema,
  status: z.enum(['verified', 'flagged', 'rejected']),
  quote_accuracy: z.enum(['exact', 'close', 'paraphrased', 'not_found']),
  dimension_correct: z.boolean(),
  issues: z.array(z.string()),
  suggestion: z.string().nullable(),
});

export const MissedInsightSchema = z.object({
  quote: z.string().min(1),
  suggested_dimension: AusganglageDimensionKeySchema,
  description: z.string().min(1),
});

export const VerificationResultSchema = z.object({
  finding_verifications: z.array(FindingVerificationSchema),
  missed_insights: z.array(MissedInsightSchema),
  consistency_issues: z.array(z.string()),
  quality_score: z.number().min(0).max(100),
  summary: z.string().min(1),
});
