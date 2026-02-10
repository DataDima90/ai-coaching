import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { EVALUATION_SYSTEM_PROMPT } from '@/lib/prompts';
import { EvaluationResultSchema } from '@/lib/schemas';
import { UseCase, UseCaseEvaluation, StageResult } from '@/types/pipeline';

function formatUseCasesForEvaluation(useCases: UseCase[], extractionSummary: string): string {
  const formatted = useCases
    .map(
      (uc) => `### ${uc.id}: ${uc.title}
**Problem:** ${uc.problemStatement}
**Description:** ${uc.description}
**AI Approach:** ${uc.aiApproach}
**Expected Benefit:** ${uc.expectedBenefit}`
    )
    .join('\n\n');

  return `Evaluate the following AI use cases generated from a client interview analysis:

## Interview Context Summary
${extractionSummary}

## Use Cases to Evaluate
${formatted}

Evaluate each use case for feasibility, business impact, and technical complexity. Be evidence-based and honest about confidence levels.`;
}

export async function evaluateUseCases(
  useCases: UseCase[],
  extractionSummary: string
): Promise<StageResult<UseCaseEvaluation[]>> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.evaluation,
    system: EVALUATION_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: formatUseCasesForEvaluation(useCases, extractionSummary),
      },
    ],
    tools: [
      {
        name: 'evaluate_use_cases',
        description: 'Evaluate AI use cases across feasibility, business impact, and technical complexity',
        input_schema: {
          type: 'object' as const,
          properties: {
            evaluations: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  useCaseId: { type: 'string' },
                  feasibility: {
                    type: 'object',
                    properties: {
                      score: { type: 'number' },
                      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                      rationale: { type: 'string' },
                    },
                    required: ['score', 'confidence', 'rationale'],
                    additionalProperties: false,
                  },
                  businessImpact: {
                    type: 'object',
                    properties: {
                      score: { type: 'number' },
                      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                      rationale: { type: 'string' },
                    },
                    required: ['score', 'confidence', 'rationale'],
                    additionalProperties: false,
                  },
                  technicalComplexity: {
                    type: 'object',
                    properties: {
                      score: { type: 'number' },
                      confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                      rationale: { type: 'string' },
                    },
                    required: ['score', 'confidence', 'rationale'],
                    additionalProperties: false,
                  },
                  openQuestions: { type: 'array', items: { type: 'string' } },
                  risks: { type: 'array', items: { type: 'string' } },
                },
                required: [
                  'useCaseId',
                  'feasibility',
                  'businessImpact',
                  'technicalComplexity',
                  'openQuestions',
                  'risks',
                ],
                additionalProperties: false,
              },
            },
          },
          required: ['evaluations'],
          additionalProperties: false,
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'evaluate_use_cases' },
  });

  // Check for truncated output
  if (response.stop_reason === 'max_tokens') {
    console.error('Evaluation output truncated (max_tokens reached)');
    return { success: false, errors: ['Evaluation output was truncated. Response too long.'] };
  }

  const toolUseBlock = response.content.find((block) => block.type === 'tool_use');

  if (!toolUseBlock || toolUseBlock.type !== 'tool_use') {
    return { success: false, errors: ['No tool_use block in evaluation response'] };
  }

  const parsed = EvaluationResultSchema.safeParse(toolUseBlock.input);

  if (!parsed.success) {
    console.error('Evaluation validation error:', parsed.error);
    return { success: false, errors: ['Failed to validate evaluation results'] };
  }

  // Post-validation: check all use cases were evaluated
  const useCaseIds = new Set(useCases.map((uc) => uc.id));
  const evaluatedIds = new Set(parsed.data.evaluations.map((e) => e.useCaseId));

  for (const id of useCaseIds) {
    if (!evaluatedIds.has(id)) {
      console.warn(`Use case ${id} was not evaluated`);
    }
  }

  for (const e of parsed.data.evaluations) {
    if (!useCaseIds.has(e.useCaseId)) {
      console.warn(`Evaluation references non-existent use case: ${e.useCaseId}`);
    }
  }

  return { success: true, data: parsed.data.evaluations };
}
