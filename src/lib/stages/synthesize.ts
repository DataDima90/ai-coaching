import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { SYNTHESIS_SYSTEM_PROMPT } from '@/lib/prompts';
import { StrategicSynthesisSchema } from '@/lib/schemas';
import { ExtractionResult } from '@/types/insights';
import { StrategicSynthesis } from '@/types/synthesis';

/**
 * Synthesizes extracted insights into executive-ready strategic themes.
 * Single LLM call with forced tool use, same pattern as other specialists.
 */
export async function synthesizeInsights(extraction: ExtractionResult): Promise<StrategicSynthesis> {
  const input = JSON.stringify(extraction, null, 2);

  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.synthesis,
    system: SYNTHESIS_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: `Analyze these extracted insights and produce a strategic synthesis:\n\n${input}`,
      },
    ],
    tools: [
      {
        name: 'strategic_synthesis',
        description: 'Produce a strategic synthesis with themes, key findings, executive brief, and connection matrix',
        input_schema: {
          type: 'object' as const,
          properties: {
            themes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  theme: { type: 'string' },
                  priority: { type: 'number', enum: [1, 2, 3] },
                  executiveSummary: { type: 'string' },
                  painPoints: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        severity: { type: 'string', enum: ['high', 'medium', 'low'] },
                        businessImpact: { type: 'string' },
                      },
                      required: ['title', 'severity', 'businessImpact'],
                      additionalProperties: false,
                    },
                  },
                  affectedProcesses: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        name: { type: 'string' },
                        howAffected: { type: 'string' },
                      },
                      required: ['name', 'howAffected'],
                      additionalProperties: false,
                    },
                  },
                  opportunities: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        potentialValue: { type: 'string' },
                      },
                      required: ['title', 'potentialValue'],
                      additionalProperties: false,
                    },
                  },
                  soWhat: { type: 'string' },
                  recommendation: { type: 'string' },
                },
                required: ['theme', 'priority', 'executiveSummary', 'painPoints', 'affectedProcesses', 'opportunities', 'soWhat', 'recommendation'],
                additionalProperties: false,
              },
            },
            executiveBrief: { type: 'string' },
            keyFindings: { type: 'array', items: { type: 'string' } },
            connectionMatrix: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  painPointTitle: { type: 'string' },
                  processName: { type: 'string' },
                  relationship: { type: 'string' },
                  severity: { type: 'string', enum: ['critical', 'significant', 'minor'] },
                },
                required: ['painPointTitle', 'processName', 'relationship', 'severity'],
                additionalProperties: false,
              },
            },
          },
          required: ['themes', 'executiveBrief', 'keyFindings', 'connectionMatrix'],
          additionalProperties: false,
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'strategic_synthesis' },
  });

  if (response.stop_reason === 'max_tokens') {
    throw new Error('Synthesis output truncated (max_tokens)');
  }

  const block = response.content.find((b) => b.type === 'tool_use');
  if (!block || block.type !== 'tool_use') {
    throw new Error('No tool_use block in synthesis response');
  }

  const parsed = StrategicSynthesisSchema.safeParse(block.input);
  if (!parsed.success) {
    console.error('Synthesis validation error:', parsed.error);
    throw new Error('Synthesis validation failed');
  }

  // Soft-validate: warn on unmatched title references
  const ppTitles = new Set(extraction.painPoints.map((p) => p.title));
  const procNames = new Set(extraction.processes.map((p) => p.name));
  for (const link of parsed.data.connectionMatrix) {
    if (!ppTitles.has(link.painPointTitle)) {
      console.warn(`Synthesis: unmatched painPointTitle "${link.painPointTitle}"`);
    }
    if (!procNames.has(link.processName)) {
      console.warn(`Synthesis: unmatched processName "${link.processName}"`);
    }
  }

  return parsed.data;
}
