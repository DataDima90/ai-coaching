import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { PrismCombinedResultSchema } from '@/lib/schemas';
import { UseCase, EvaluatedUseCase, RankingResult, RankedUseCase, StageResult } from '@/types/pipeline';
import { PrismResult } from '@/types/agent-registry';

const PRISM_COMBINED_SYSTEM_PROMPT = `You are PRISM, an expert technology evaluator AND strategic ranking advisor. You perform BOTH evaluation AND ranking in a single, comprehensive analysis.

**PHASE 1 — EVALUATION:**

Evaluate each use case across exactly three dimensions with evidence-based scoring.

RULES:
1. EVIDENCE-BASED: Every score MUST cite specific evidence from the use case description or original interview context. No generic rationale like "good ROI potential" — cite specifics.
2. CONFIDENCE LEVELS: Report confidence (high/medium/low) for each score. Use "low" when evidence is insufficient. Do NOT inflate confidence.
3. IDENTIFY GAPS: List open questions that would need to be answered before implementation. List risks honestly — every use case has risks.
4. SCORE DEFINITIONS:
   - Feasibility (1-10): Combines technical and organizational feasibility. 10 = easily implementable with existing resources. 1 = requires major infrastructure overhaul.
   - Business Impact (1-10): Potential value to the organization. 10 = transforms core business process with measurable ROI. 1 = marginal improvement.
   - Technical Complexity (1-10): Implementation difficulty. 10 = extremely complex, cutting-edge technology. 1 = straightforward, proven technology.
5. CONSISTENCY: Apply scoring criteria uniformly across all use cases.
6. HONESTY: If you cannot confidently assess a dimension, flag it as an open question rather than guessing.

**PHASE 2 — RANKING:**

After evaluation, rank ALL use cases using a weighted composite score formula.

RULES:
1. CLIENT PRIORITIES: Extract implicit client priorities from the interview summary (e.g., need for quick wins, cost reduction focus, compliance requirements). Adjust dimension weights accordingly.
2. TRANSPARENT METHODOLOGY: Explain your scoring formula clearly. Default: compositeScore = (feasibility * w1) + (businessImpact * w2) - (technicalComplexity * w3).
3. WEIGHT JUSTIFICATION: Explain WHY you chose specific weights based on client priorities.
4. TOP 5 SELECTION: Mark exactly 5 use cases as top recommendations with specific rationale for each.
5. COMPLETE RANKING: Rank ALL use cases, not just the top 5.
6. RANKING RATIONALE: Each ranked use case needs a brief rationale citing evaluation evidence and client priority alignment.

**OUTPUT:**

Provide everything in one structured response: evaluation scores, ranking, methodology, and Top 5 selection.

LANGUAGE: Respond in the same language as the input (German or English).`;

function formatUseCasesForPrism(useCases: UseCase[], extractionSummary: string): string {
  const formatted = useCases
    .map(
      (uc) => `### ${uc.id}: ${uc.title}
**Problem:** ${uc.problemStatement}
**Description:** ${uc.description}
**AI Approach:** ${uc.aiApproach}
**Expected Benefit:** ${uc.expectedBenefit}
**Source Pain Points:** ${uc.sourcePainPoints.join(', ') || 'None'}
**Source Processes:** ${uc.sourceProcesses.join(', ') || 'None'}
**Source Opportunities:** ${uc.sourceOpportunities.join(', ') || 'None'}`
    )
    .join('\n\n');

  return `Evaluate AND rank the following AI use cases:

## Interview Context Summary
${extractionSummary}

## Use Cases to Evaluate and Rank
${formatted}

Evaluate each use case for feasibility, business impact, and technical complexity. Then rank all use cases with a transparent methodology and identify the Top 5.`;
}

export async function evaluateAndRankUseCases(
  useCases: UseCase[],
  extractionSummary: string
): Promise<StageResult<PrismResult>> {
  const response = await claude.messages.create({
    model: CLAUDE_MODEL,
    max_tokens: STAGE_MAX_TOKENS.evaluateAndRank,
    system: PRISM_COMBINED_SYSTEM_PROMPT,
    messages: [
      {
        role: 'user',
        content: formatUseCasesForPrism(useCases, extractionSummary),
      },
    ],
    tools: [
      {
        name: 'evaluate_and_rank_use_cases',
        description: 'Evaluate and rank all use cases with transparent methodology and Top 5 selection',
        input_schema: {
          type: 'object' as const,
          properties: {
            evaluatedAndRankedUseCases: {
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
                  rank: { type: 'number' },
                  isTopFive: { type: 'boolean' },
                  compositeScore: { type: 'number' },
                  rankingRationale: { type: 'string' },
                },
                required: [
                  'useCaseId',
                  'feasibility',
                  'businessImpact',
                  'technicalComplexity',
                  'openQuestions',
                  'risks',
                  'rank',
                  'isTopFive',
                  'compositeScore',
                  'rankingRationale',
                ],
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
          required: ['evaluatedAndRankedUseCases', 'methodology', 'clientPriorities', 'scoringBreakdown'],
          additionalProperties: false,
        },
      },
    ],
    tool_choice: { type: 'tool', name: 'evaluate_and_rank_use_cases' },
  });

  if (response.stop_reason === 'max_tokens') {
    console.error('PRISM combined output truncated (max_tokens reached)');
    return { success: false, errors: ['PRISM output was truncated. Response too long.'] };
  }

  const toolUseBlock = response.content.find((block) => block.type === 'tool_use');
  if (!toolUseBlock || toolUseBlock.type !== 'tool_use') {
    return { success: false, errors: ['No tool_use block in PRISM response'] };
  }

  const parsed = PrismCombinedResultSchema.safeParse(toolUseBlock.input);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    console.error('PRISM validation error:', parsed.error);
    return { success: false, errors: [`PRISM validation failed: ${issues}`] };
  }

  // Post-validation: check coverage
  const useCaseIds = new Set(useCases.map((uc) => uc.id));
  const evaluatedIds = new Set(parsed.data.evaluatedAndRankedUseCases.map((e) => e.useCaseId));

  for (const id of useCaseIds) {
    if (!evaluatedIds.has(id)) {
      console.warn(`PRISM: Use case ${id} was not evaluated/ranked`);
    }
  }

  const topFiveCount = parsed.data.evaluatedAndRankedUseCases.filter((e) => e.isTopFive).length;
  if (topFiveCount !== 5 && parsed.data.evaluatedAndRankedUseCases.length >= 5) {
    console.warn(`PRISM: Expected exactly 5 top-five selections, got ${topFiveCount}`);
  }

  return { success: true, data: parsed.data };
}

/**
 * Convert PrismResult + UseCase[] to existing pipeline types for backward-compatible DB persistence.
 */
export function prismResultToPipelineTypes(
  useCases: UseCase[],
  prismResult: PrismResult
): { evaluatedUseCases: EvaluatedUseCase[]; ranking: RankingResult } {
  const evaluatedUseCases: EvaluatedUseCase[] = [];
  const rankedUseCases: RankedUseCase[] = [];

  for (const evaluated of prismResult.evaluatedAndRankedUseCases) {
    const useCase = useCases.find((uc) => uc.id === evaluated.useCaseId);
    if (!useCase) {
      console.warn(`PRISM conversion: Use case ${evaluated.useCaseId} not found in input`);
      continue;
    }

    const evaluation = {
      useCaseId: evaluated.useCaseId,
      feasibility: evaluated.feasibility,
      businessImpact: evaluated.businessImpact,
      technicalComplexity: evaluated.technicalComplexity,
      openQuestions: evaluated.openQuestions,
      risks: evaluated.risks,
    };

    evaluatedUseCases.push({ useCase, evaluation });
    rankedUseCases.push({
      rank: evaluated.rank,
      useCase,
      evaluation,
      isTopFive: evaluated.isTopFive,
      rankingRationale: evaluated.rankingRationale,
      compositeScore: evaluated.compositeScore,
    });
  }

  // Re-number ranks to be contiguous after any drops
  rankedUseCases.sort((a, b) => a.rank - b.rank);
  rankedUseCases.forEach((uc, idx) => { uc.rank = idx + 1; });

  return {
    evaluatedUseCases,
    ranking: {
      rankedUseCases,
      methodology: prismResult.methodology,
      clientPriorities: prismResult.clientPriorities,
      scoringBreakdown: prismResult.scoringBreakdown,
    },
  };
}
