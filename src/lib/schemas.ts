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
