import { runExtraction } from '@/lib/stages/extract';
import { generateUseCases } from '@/lib/stages/generate';
import { evaluateUseCases } from '@/lib/stages/evaluate';
import { rankUseCases } from '@/lib/stages/rank';
import { CoordinatorState } from '@/types/agent';
import {
  PipelineResult,
  CompletedStages,
  EvaluatedUseCase,
  RankedUseCase,
} from '@/types/pipeline';
import { updatePipelineStage } from '@/lib/db/pipelines';

interface SpecialistResult {
  success: boolean;
  summary: string;
  error?: string;
}

/**
 * Executes a specialist function based on coordinator tool call.
 * Tool inputs are informative only - actual data comes from CoordinatorState.
 * Mutates state to save results and returns summary for coordinator context.
 */
export async function executeSpecialist(
  toolName: string,
  toolInput: Record<string, unknown>,
  state: CoordinatorState,
  pipelineId?: string
): Promise<SpecialistResult> {
  try {
    switch (toolName) {
      case 'extract_insights': {
        const extraction = await runExtraction(state.transcript);
        state.extraction = extraction;
        if (pipelineId) await updatePipelineStage(pipelineId, 'extraction', extraction);

        const summary = `Extracted ${extraction.painPoints.length} pain points, ${extraction.processes.length} processes, ${extraction.opportunities.length} opportunities. Summary: ${extraction.summary}`;
        return { success: true, summary };
      }

      case 'generate_use_cases': {
        if (!state.extraction) {
          return {
            success: false,
            summary: '',
            error: 'Cannot generate use cases: extraction not completed',
          };
        }

        const result = await generateUseCases(state.extraction);
        if (!result.success || !result.data) {
          return {
            success: false,
            summary: '',
            error: 'Use case generation failed',
          };
        }

        state.useCases = result.data;
        if (pipelineId) await updatePipelineStage(pipelineId, 'use_cases', result.data);
        const painPointsCovered = new Set(
          result.data.flatMap((uc) => uc.sourcePainPoints)
        ).size;

        return {
          success: true,
          summary: `Generated ${result.data.length} AI use cases covering ${painPointsCovered} pain points`,
        };
      }

      case 'evaluate_use_cases': {
        if (!state.useCases || !state.extraction) {
          return {
            success: false,
            summary: '',
            error:
              'Cannot evaluate use cases: use cases or extraction not completed',
          };
        }

        const result = await evaluateUseCases(
          state.useCases,
          state.extraction.summary
        );
        if (!result.success || !result.data) {
          return {
            success: false,
            summary: '',
            error: 'Use case evaluation failed',
          };
        }

        // Join logic: build EvaluatedUseCase[] from UseCase + UseCaseEvaluation
        const evaluations = result.data;
        const missingEvals: string[] = [];
        const notEvaluatedPlaceholder = (ucId: string) => ({
          useCaseId: ucId,
          feasibility: { score: 5, confidence: 'low' as const, rationale: 'Not evaluated — ID mismatch between generation and evaluation stages' },
          businessImpact: { score: 5, confidence: 'low' as const, rationale: 'Not evaluated — ID mismatch between generation and evaluation stages' },
          technicalComplexity: { score: 5, confidence: 'low' as const, rationale: 'Not evaluated — ID mismatch between generation and evaluation stages' },
          openQuestions: ['Use case was not matched to an evaluation — manual review required'],
          risks: ['Evaluation data missing due to ID mismatch'],
        });

        state.evaluatedUseCases = state.useCases.map((uc) => {
          const evaluation = evaluations.find((e) => e.useCaseId === uc.id);
          if (!evaluation) {
            missingEvals.push(uc.id);
          }
          return {
            useCase: uc,
            evaluation: evaluation ?? notEvaluatedPlaceholder(uc.id),
          };
        });

        // Fail the stage if more than half the evaluations are mismatched
        if (missingEvals.length > state.useCases.length / 2) {
          state.evaluatedUseCases = undefined;
          return {
            success: false,
            summary: '',
            error: `Evaluation ID mismatch too severe: ${missingEvals.length}/${state.useCases.length} use cases had no matching evaluation. IDs: ${missingEvals.join(', ')}`,
          };
        }
        if (missingEvals.length > 0) {
          console.warn(`Evaluation ID mismatch for use cases: ${missingEvals.join(', ')}. Used neutral placeholder.`);
        }

        if (pipelineId) await updatePipelineStage(pipelineId, 'evaluated_use_cases', state.evaluatedUseCases);

        const avgFeasibility =
          evaluations.reduce((sum, e) => sum + e.feasibility.score, 0) /
          evaluations.length;
        const avgImpact =
          evaluations.reduce((sum, e) => sum + e.businessImpact.score, 0) /
          evaluations.length;

        const mismatchNote = missingEvals.length > 0
          ? ` (${missingEvals.length} ID mismatches — used placeholder evaluations)`
          : '';

        return {
          success: true,
          summary: `Evaluated ${evaluations.length} use cases. Avg feasibility: ${avgFeasibility.toFixed(1)}, avg impact: ${avgImpact.toFixed(1)}${mismatchNote}`,
        };
      }

      case 'rank_use_cases': {
        if (!state.evaluatedUseCases || !state.extraction) {
          return {
            success: false,
            summary: '',
            error:
              'Cannot rank use cases: evaluated use cases or extraction not completed',
          };
        }

        const result = await rankUseCases(
          state.evaluatedUseCases,
          state.extraction.summary
        );
        if (!result.success || !result.data) {
          return {
            success: false,
            summary: '',
            error: 'Use case ranking failed',
          };
        }

        const rawRanking = result.data;

        // Join logic: build RankedUseCase[] with full UseCase + Evaluation + Ranking info
        const droppedIds: string[] = [];
        const rankedUseCases: RankedUseCase[] = rawRanking.rankedUseCases
          .map((ranked) => {
            const euc = state.evaluatedUseCases!.find(
              (e) => e.useCase.id === ranked.useCaseId
            );
            if (!euc) {
              droppedIds.push(ranked.useCaseId);
              return null;
            }
            return {
              rank: ranked.rank,
              useCase: euc.useCase,
              evaluation: euc.evaluation,
              isTopFive: ranked.isTopFive,
              rankingRationale: ranked.rankingRationale,
              compositeScore: ranked.compositeScore,
            };
          })
          .filter((uc): uc is RankedUseCase => uc !== null);

        // Fail if too many use cases were dropped due to ID mismatches
        if (droppedIds.length > rawRanking.rankedUseCases.length / 2) {
          return {
            success: false,
            summary: '',
            error: `Ranking ID mismatch too severe: ${droppedIds.length}/${rawRanking.rankedUseCases.length} ranked entries had no matching evaluated use case. IDs: ${droppedIds.join(', ')}`,
          };
        }
        if (droppedIds.length > 0) {
          console.warn(`Ranking references unknown use case IDs: ${droppedIds.join(', ')}. Dropped from results.`);
        }

        // Re-number ranks to be contiguous after drops
        rankedUseCases.forEach((uc, idx) => { uc.rank = idx + 1; });

        state.ranking = {
          rankedUseCases,
          methodology: rawRanking.methodology,
          clientPriorities: rawRanking.clientPriorities,
          scoringBreakdown: rawRanking.scoringBreakdown,
        };
        if (pipelineId) await updatePipelineStage(pipelineId, 'ranking', state.ranking);

        const topFive = rankedUseCases
          .filter((uc) => uc.isTopFive)
          .map((uc) => uc.useCase.title)
          .join(', ');

        const dropNote = droppedIds.length > 0
          ? ` (${droppedIds.length} entries dropped due to ID mismatches)`
          : '';

        return {
          success: true,
          summary: `Ranked ${rankedUseCases.length} use cases${dropNote}. Top 5: ${topFive}`,
        };
      }

      default:
        return {
          success: false,
          summary: '',
          error: `Unknown specialist tool: ${toolName}`,
        };
    }
  } catch (error) {
    console.error(`Specialist error (${toolName}):`, error);
    return {
      success: false,
      summary: '',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Builds final PipelineResult from CoordinatorState.
 * Validates completeness and returns enriched/joined types.
 */
export function buildPipelineResult(state: CoordinatorState): PipelineResult {
  if (
    !state.extraction ||
    !state.useCases ||
    !state.evaluatedUseCases ||
    !state.ranking
  ) {
    throw new Error(
      'Cannot build pipeline result: not all stages completed in coordinator state'
    );
  }

  return {
    extraction: state.extraction,
    useCases: state.useCases,
    evaluatedUseCases: state.evaluatedUseCases,
    ranking: state.ranking,
  };
}

/**
 * Converts CoordinatorState to CompletedStages for checkpoint events.
 */
export function stateToCompletedStages(
  state: CoordinatorState
): CompletedStages {
  return {
    extraction: state.extraction,
    useCases: state.useCases,
    evaluatedUseCases: state.evaluatedUseCases,
    ranking: state.ranking,
  };
}
