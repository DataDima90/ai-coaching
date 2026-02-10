import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { GENERATION_SYSTEM_PROMPT } from '@/lib/prompts';
import { UseCaseGenerationResultSchema } from '@/lib/schemas';
import { ExtractionResult } from '@/types/insights';
import { UseCase, StageResult } from '@/types/pipeline';

function formatExtractionForGeneration(extraction: ExtractionResult): string {
  const painPoints = extraction.painPoints
    .map((pp) => `- **${pp.title}** (${pp.severity}): ${pp.description}`)
    .join('\n');

  const processes = extraction.processes
    .map(
      (p) =>
        `- **${p.name}**: ${p.description}\n  Steps: ${p.steps.join(', ')}\n  Inefficiencies: ${p.inefficiencies.join(', ')}`
    )
    .join('\n');

  const opportunities = extraction.opportunities
    .map((o) => `- **${o.title}** (${o.impact}): ${o.description}`)
    .join('\n');

  return `Generate AI/GenAI use cases based on these extracted interview insights:

## Interview Summary
${extraction.summary}

## Pain Points
${painPoints}

## Processes
${processes}

## Opportunities
${opportunities}

Generate 8-15 concrete, problem-first AI use cases that directly address these insights.`;
}

export async function generateUseCases(
  extraction: ExtractionResult
): Promise<StageResult<UseCase[]>> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.generation,
    system: GENERATION_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: formatExtractionForGeneration(extraction),
      },
    ],
    tools: [
      {
        name: 'generate_use_cases',
        description: 'Generate structured AI use cases from extracted interview insights',
        input_schema: {
          type: 'object' as const,
          properties: {
            useCases: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  description: { type: 'string' },
                  problemStatement: { type: 'string' },
                  aiApproach: { type: 'string' },
                  expectedBenefit: { type: 'string' },
                  sourcePainPoints: { type: 'array', items: { type: 'string' } },
                  sourceProcesses: { type: 'array', items: { type: 'string' } },
                  sourceOpportunities: { type: 'array', items: { type: 'string' } },
                },
                required: [
                  'id',
                  'title',
                  'description',
                  'problemStatement',
                  'aiApproach',
                  'expectedBenefit',
                  'sourcePainPoints',
                  'sourceProcesses',
                  'sourceOpportunities',
                ],
                additionalProperties: false,
              },
            },
          },
          required: ['useCases'],
          additionalProperties: false,
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'generate_use_cases' },
  });

  // Check for truncated output
  if (response.stop_reason === 'max_tokens') {
    console.error('Generation output truncated (max_tokens reached)');
    return { success: false, errors: ['Generation output was truncated. Response too long.'] };
  }

  const toolUseBlock = response.content.find((block) => block.type === 'tool_use');

  if (!toolUseBlock || toolUseBlock.type !== 'tool_use') {
    return { success: false, errors: ['No tool_use block in generation response'] };
  }

  const parsed = UseCaseGenerationResultSchema.safeParse(toolUseBlock.input);

  if (!parsed.success) {
    console.error('Generation validation error:', parsed.error);
    return { success: false, errors: ['Failed to validate generated use cases'] };
  }

  // Soft validation: log warnings for unmatched source references
  const painPointTitles = new Set(extraction.painPoints.map((pp) => pp.title));
  const processNames = new Set(extraction.processes.map((p) => p.name));
  const opportunityTitles = new Set(extraction.opportunities.map((o) => o.title));

  for (const uc of parsed.data.useCases) {
    for (const ref of uc.sourcePainPoints) {
      if (!painPointTitles.has(ref)) {
        console.warn(`Use case ${uc.id}: unmatched pain point reference "${ref}"`);
      }
    }
    for (const ref of uc.sourceProcesses) {
      if (!processNames.has(ref)) {
        console.warn(`Use case ${uc.id}: unmatched process reference "${ref}"`);
      }
    }
    for (const ref of uc.sourceOpportunities) {
      if (!opportunityTitles.has(ref)) {
        console.warn(`Use case ${uc.id}: unmatched opportunity reference "${ref}"`);
      }
    }
  }

  return { success: true, data: parsed.data.useCases };
}
