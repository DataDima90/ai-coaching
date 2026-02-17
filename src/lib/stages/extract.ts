import { claude, EXTRACTION_SYSTEM_PROMPT, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { ExtractionResultSchema } from '@/lib/schemas';
import { ExtractionResult } from '@/types/insights';

/**
 * Extracts structured insights (pain points, processes, opportunities) from interview transcript.
 * Refactored from pipeline.ts for Phase 3 specialist pattern.
 */
export async function runExtraction(transcript: string): Promise<ExtractionResult> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.extraction,
    system: EXTRACTION_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Analyze this interview transcript and extract structured insights:\n\n${transcript}`,
      },
    ],
    tools: [
      {
        name: 'extract_insights',
        description: 'Extract structured insights from the interview transcript',
        input_schema: {
          type: 'object' as const,
          properties: {
            painPoints: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                  quote: { type: 'string' },
                },
                required: ['title', 'description', 'severity'],
                additionalProperties: false,
              },
            },
            processes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  steps: { type: 'array', items: { type: 'string' } },
                  inefficiencies: { type: 'array', items: { type: 'string' } },
                },
                required: ['name', 'description', 'steps', 'inefficiencies'],
                additionalProperties: false,
              },
            },
            opportunities: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  impact: { type: 'string', enum: ['high', 'medium', 'low'] },
                  relatedPainPoints: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'description', 'impact', 'relatedPainPoints'],
                additionalProperties: false,
              },
            },
            summary: { type: 'string' },
          },
          required: ['painPoints', 'processes', 'opportunities', 'summary'],
          additionalProperties: false,
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'extract_insights' },
  });

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Extraction output truncated (max_tokens)');
  }

  const block = response.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') {
    throw new Error('No tool_use block in extraction response');
  }

  const parsed = ExtractionResultSchema.safeParse(block.input);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    console.error('Extraction validation error:', parsed.error);
    throw new Error(`Extraction validation failed: ${issues}`);
  }

  return parsed.data;
}
