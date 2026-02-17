/**
 * Pipeline Results - Normalized SQL Storage
 *
 * This module provides the same interface as before but now uses
 * normalized SQL tables instead of JSONB columns.
 */

import { supabase } from './supabase';
import { PipelineResults } from '@/types/pipeline-results';
import { ExtractionResult } from '@/types/insights';
import { UseCase, EvaluatedUseCase, RankingResult } from '@/types/pipeline';
import {
  saveExtraction,
  saveUseCases,
  saveEvaluations,
  saveRankings,
  loadFullExtraction,
  loadUseCases,
  loadUseCasesWithDetails,
} from './normalized';
import { saveSynthesis, loadSynthesis } from './normalized/synthesis';

/**
 * Save pipeline results to normalized SQL tables
 */
export async function savePipelineResults(
  clientId: string,
  data: Partial<Pick<PipelineResults, 'extraction' | 'use_cases' | 'evaluated_use_cases' | 'ranking' | 'synthesis'>>
): Promise<PipelineResults> {
  // Save extraction data
  if (data.extraction) {
    await saveExtraction({
      clientId,
      summary: data.extraction.summary,
      painPoints: data.extraction.painPoints.map((pp) => ({
        title: pp.title,
        description: pp.description,
        severity: pp.severity,
        quote: pp.quote,
      })),
      processes: data.extraction.processes.map((proc) => ({
        name: proc.name,
        description: proc.description,
        steps: proc.steps,
        inefficiencies: proc.inefficiencies,
      })),
      opportunities: data.extraction.opportunities.map((opp) => ({
        title: opp.title,
        description: opp.description,
        impact: opp.impact,
        relatedPainPoints: opp.relatedPainPoints,
      })),
    });
  }

  // Save use cases
  if (data.use_cases) {
    await saveUseCases({
      clientId,
      useCases: data.use_cases.map((uc) => ({
        useCaseId: uc.id,
        title: uc.title,
        description: uc.description,
        problemStatement: uc.problemStatement,
        aiApproach: uc.aiApproach,
        expectedBenefit: uc.expectedBenefit,
        sourcePainPoints: uc.sourcePainPoints,
        sourceProcesses: uc.sourceProcesses,
        sourceOpportunities: uc.sourceOpportunities,
      })),
    });
  }

  // Save evaluations
  if (data.evaluated_use_cases) {
    await saveEvaluations({
      clientId,
      evaluations: data.evaluated_use_cases.map((euc) => ({
        useCaseId: euc.useCase.id,
        feasibilityScore: euc.evaluation.feasibility.score,
        feasibilityConfidence: euc.evaluation.feasibility.confidence,
        feasibilityRationale: euc.evaluation.feasibility.rationale,
        businessImpactScore: euc.evaluation.businessImpact.score,
        businessImpactConfidence: euc.evaluation.businessImpact.confidence,
        businessImpactRationale: euc.evaluation.businessImpact.rationale,
        technicalComplexityScore: euc.evaluation.technicalComplexity.score,
        technicalComplexityRationale: euc.evaluation.technicalComplexity.rationale,
        openQuestions: euc.evaluation.openQuestions || [],
        risks: euc.evaluation.risks || [],
      })),
    });
  }

  // Save rankings
  if (data.ranking && data.ranking.rankedUseCases) {
    await saveRankings({
      clientId,
      methodology: data.ranking.methodology,
      clientPriorities: data.ranking.clientPriorities || [],
      scoringBreakdown: data.ranking.scoringBreakdown || {
        feasibilityWeight: 0.33,
        businessImpactWeight: 0.34,
        technicalComplexityWeight: 0.33,
      },
      rankings: data.ranking.rankedUseCases.map((ruc) => ({
        useCaseId: ruc.useCase.id,
        rank: ruc.rank,
        isTopFive: ruc.isTopFive,
        compositeScore: ruc.compositeScore,
        rankingRationale: ruc.rankingRationale,
      })),
    });
  }

  // Save synthesis
  if (data.synthesis) {
    await saveSynthesis(clientId, data.synthesis);
  }

  // Return the current state (load what we just saved)
  const result = await loadPipelineResults(clientId);
  if (!result) {
    throw new Error('Failed to load pipeline results after save');
  }
  return result;
}

/**
 * Load pipeline results from normalized SQL tables
 * Converts to the legacy PipelineResults format for backward compatibility
 */
export async function loadPipelineResults(clientId: string): Promise<PipelineResults | null> {
  // Load extraction with related data
  const extractionData = await loadFullExtraction(clientId);

  // Load use cases (basic data for pipeline tools)
  const useCaseRows = await loadUseCases(clientId);

  // Load use cases with details (for evaluations and rankings)
  const useCasesWithDetails = await loadUseCasesWithDetails(clientId);

  // Load ranking metadata
  const { data: rankingMeta } = await supabase
    .from('client_rankings')
    .select('*')
    .eq('client_id', clientId)
    .maybeSingle();

  // If nothing exists, return null
  if (!extractionData && useCaseRows.length === 0) {
    return null;
  }

  // Build extraction result
  let extraction: ExtractionResult | null = null;
  if (extractionData) {
    extraction = {
      summary: extractionData.extraction.summary,
      painPoints: extractionData.painPoints.map((pp) => ({
        title: pp.title,
        description: pp.description,
        severity: pp.severity as 'high' | 'medium' | 'low',
        quote: pp.quote || undefined,
      })),
      processes: extractionData.processes.map((proc) => ({
        name: proc.name,
        description: proc.description,
        steps: proc.steps,
        inefficiencies: proc.inefficiencies,
      })),
      opportunities: extractionData.opportunities.map((opp) => ({
        title: opp.title,
        description: opp.description,
        impact: opp.impact as 'high' | 'medium' | 'low',
        relatedPainPoints: opp.related_pain_points,
      })),
    };
  }

  // Build use cases array
  const useCases: UseCase[] = useCaseRows.map((uc) => ({
    id: uc.use_case_id,
    title: uc.title,
    description: uc.description,
    problemStatement: uc.problem_statement,
    aiApproach: uc.ai_approach,
    expectedBenefit: uc.expected_benefit,
    sourcePainPoints: uc.source_pain_points,
    sourceProcesses: uc.source_processes,
    sourceOpportunities: uc.source_opportunities,
  }));

  // Build evaluated use cases (only those with evaluations)
  const evaluatedUseCases: EvaluatedUseCase[] = useCasesWithDetails
    .filter((uc) => uc.feasibility_score !== null)
    .map((uc) => ({
      useCase: {
        id: uc.use_case_id,
        title: uc.title,
        description: uc.description,
        problemStatement: uc.problem_statement,
        aiApproach: uc.ai_approach,
        expectedBenefit: uc.expected_benefit,
        sourcePainPoints: uc.source_pain_points,
        sourceProcesses: uc.source_processes,
        sourceOpportunities: uc.source_opportunities,
      },
      evaluation: {
        useCaseId: uc.use_case_id,
        feasibility: {
          score: uc.feasibility_score!,
          confidence: uc.feasibility_confidence as 'high' | 'medium' | 'low',
          rationale: uc.feasibility_rationale!,
        },
        businessImpact: {
          score: uc.business_impact_score!,
          confidence: uc.business_impact_confidence as 'high' | 'medium' | 'low',
          rationale: uc.business_impact_rationale!,
        },
        technicalComplexity: {
          score: uc.technical_complexity_score!,
          confidence: 'medium' as const, // Not stored separately
          rationale: uc.technical_complexity_rationale!,
        },
        openQuestions: uc.open_questions || [],
        risks: uc.risks || [],
      },
    }));

  // Build ranking result (only if rankings exist)
  let ranking: RankingResult | null = null;
  const rankedUseCases = useCasesWithDetails.filter((uc) => uc.rank !== null);
  if (rankedUseCases.length > 0 && rankingMeta) {
    ranking = {
      rankedUseCases: rankedUseCases.map((uc) => {
        const evaluated = evaluatedUseCases.find((e) => e.useCase.id === uc.use_case_id);
        return {
          rank: uc.rank!,
          useCase: evaluated?.useCase || {
            id: uc.use_case_id,
            title: uc.title,
            description: uc.description,
            problemStatement: uc.problem_statement,
            aiApproach: uc.ai_approach,
            expectedBenefit: uc.expected_benefit,
            sourcePainPoints: uc.source_pain_points,
            sourceProcesses: uc.source_processes,
            sourceOpportunities: uc.source_opportunities,
          },
          evaluation: evaluated?.evaluation || {
            useCaseId: uc.use_case_id,
            feasibility: { score: 0, confidence: 'low' as const, rationale: '' },
            businessImpact: { score: 0, confidence: 'low' as const, rationale: '' },
            technicalComplexity: { score: 0, confidence: 'low' as const, rationale: '' },
            openQuestions: [],
            risks: [],
          },
          isTopFive: uc.is_top_five || false,
          rankingRationale: uc.ranking_rationale || '',
          compositeScore: Number(uc.composite_score) || 0,
        };
      }),
      methodology: rankingMeta.methodology,
      clientPriorities: rankingMeta.client_priorities || [],
      scoringBreakdown: {
        feasibilityWeight: Number(rankingMeta.feasibility_weight),
        businessImpactWeight: Number(rankingMeta.business_impact_weight),
        technicalComplexityWeight: Number(rankingMeta.technical_complexity_weight),
      },
    };
  }

  // Build the result object
  // Note: id and timestamps are synthetic since we don't have the pipeline_results row anymore
  return {
    id: clientId, // Use clientId as pseudo-id
    client_id: clientId,
    extraction,
    use_cases: useCases.length > 0 ? useCases : null,
    evaluated_use_cases: evaluatedUseCases.length > 0 ? evaluatedUseCases : null,
    ranking,
    synthesis: await loadSynthesis(clientId),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}
