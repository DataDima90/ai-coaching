import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { RANKING_SYSTEM_PROMPT } from '@/lib/prompts';
import { RankingResultSchema } from '@/lib/schemas';
import { EvaluatedUseCase, StageResult } from '@/types/pipeline';

// Raw ranking output from Claude (uses useCaseId references, not full objects)
export interface RawRankingResult {
  rankedUseCases: {
    rank: number;
    useCaseId: string;
    isTopFive: boolean;
    rankingRationale: string;
    compositeScore: number;
  }[];
  methodology: string;
  clientPriorities: string[];
  scoringBreakdown: {
    feasibilityWeight: number;
    businessImpactWeight: number;
    technicalComplexityWeight: number;
  };
}

function formatEvaluatedUseCasesForRanking(
  evaluatedUseCases: EvaluatedUseCase[],
  extractionSummary: string
): string {
  const formatted = evaluatedUseCases
    .map(
      (euc) => `### ${euc.useCase.id}: ${euc.useCase.title}
**Description:** ${euc.useCase.description}
**Problem:** ${euc.useCase.problemStatement}
**Feasibility:** ${euc.evaluation.feasibility.score}/10 (${euc.evaluation.feasibility.confidence}) — ${euc.evaluation.feasibility.rationale}
**Business Impact:** ${euc.evaluation.businessImpact.score}/10 (${euc.evaluation.businessImpact.confidence}) — ${euc.evaluation.businessImpact.rationale}
**Technical Complexity:** ${euc.evaluation.technicalComplexity.score}/10 (${euc.evaluation.technicalComplexity.confidence}) — ${euc.evaluation.technicalComplexity.rationale}
**Open Questions:** ${euc.evaluation.openQuestions.join('; ') || 'None'}
**Risks:** ${euc.evaluation.risks.join('; ') || 'None'}`
    )
    .join('\n\n');

  return `Rank the following evaluated AI use cases for the client:

## Interview Summary (Client Context)
${extractionSummary}

## Evaluated Use Cases
${formatted}

Rank all use cases, identify the Top 5, and explain your methodology transparently.`;
}

export async function rankUseCases(
  evaluatedUseCases: EvaluatedUseCase[],
  extractionSummary: string
): Promise<StageResult<RawRankingResult>> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.ranking,
    system: RANKING_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: formatEvaluatedUseCasesForRanking(evaluatedUseCases, extractionSummary),
      },
    ],
    tools: [
      {
        name: 'rank_use_cases',
        description: 'Rank evaluated use cases with transparent methodology and Top 5 selection',
        input_schema: {
          type: 'object' as const,
          properties: {
            rankedUseCases: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  rank: { type: 'number' },
                  useCaseId: { type: 'string' },
                  isTopFive: { type: 'boolean' },
                  rankingRationale: { type: 'string' },
                  compositeScore: { type: 'number' },
                },
                required: ['rank', 'useCaseId', 'isTopFive', 'rankingRationale', 'compositeScore'],
                additionalProperties: false,
              },
            },
            methodology: { type: 'string' },
            clientPriorities: { type: 'array', items: { type: 'string' } },
            scoringBreakdown: {
              type: 'object',
              properties: {
                feasibilityWeight: { type: 'number' },
                businessImpactWeight: { type: 'number' },
                technicalComplexityWeight: { type: 'number' },
              },
              required: ['feasibilityWeight', 'businessImpactWeight', 'technicalComplexityWeight'],
              additionalProperties: false,
            },
          },
          required: ['rankedUseCases', 'methodology', 'clientPriorities', 'scoringBreakdown'],
          additionalProperties: false,
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'rank_use_cases' },
  });

  // Check for truncated output
  if (response.stop_reason === 'max_tokens') {
    console.error('Ranking output truncated (max_tokens reached)');
    return { success: false, errors: ['Ranking output was truncated. Response too long.'] };
  }

  const toolUseBlock = response.content.find((block) => block.type === 'tool_use');

  if (!toolUseBlock || toolUseBlock.type !== 'tool_use') {
    return { success: false, errors: ['No tool_use block in ranking response'] };
  }

  const parsed = RankingResultSchema.safeParse(toolUseBlock.input);

  if (!parsed.success) {
    console.error('Ranking validation error:', parsed.error);
    return { success: false, errors: ['Failed to validate ranking results'] };
  }

  // Post-validation: completeness and consistency checks
  const useCaseIds = new Set(evaluatedUseCases.map((euc) => euc.useCase.id));
  const rankedIds = new Set(parsed.data.rankedUseCases.map((r) => r.useCaseId));

  for (const id of useCaseIds) {
    if (!rankedIds.has(id)) {
      console.warn(`Use case ${id} was not ranked`);
    }
  }

  const topFiveCount = parsed.data.rankedUseCases.filter((r) => r.isTopFive).length;
  if (topFiveCount !== 5 && parsed.data.rankedUseCases.length >= 5) {
    console.warn(`Expected exactly 5 top-five selections, got ${topFiveCount}`);
  }

  return { success: true, data: parsed.data as RawRankingResult };
}
