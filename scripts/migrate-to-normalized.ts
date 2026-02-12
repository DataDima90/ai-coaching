/**
 * Data migration script: JSONB -> Normalized tables
 *
 * Migrates existing pipeline_results data from JSONB columns to the new
 * normalized tables (extractions, pain_points, processes, opportunities,
 * client_use_cases, use_case_evaluations, use_case_rankings, client_rankings).
 *
 * Run this ONCE after the schema migration has been applied.
 *
 * Usage: npx tsx scripts/migrate-to-normalized.ts
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { resolve } from 'path';

// Load environment variables
config({ path: resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing Supabase credentials in .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

interface PipelineResult {
  id: string;
  client_id: string;
  extraction: {
    summary: string;
    painPoints: Array<{
      title: string;
      description: string;
      severity: 'high' | 'medium' | 'low';
      quote?: string;
    }>;
    processes: Array<{
      name: string;
      description: string;
      steps: string[];
      inefficiencies: string[];
    }>;
    opportunities: Array<{
      title: string;
      description: string;
      impact: 'high' | 'medium' | 'low';
      relatedPainPoints: string[];
    }>;
  } | null;
  use_cases: Array<{
    id: string;
    title: string;
    description: string;
    problemStatement: string;
    aiApproach: string;
    expectedBenefit: string;
    sourcePainPoints: string[];
    sourceProcesses: string[];
    sourceOpportunities: string[];
  }> | null;
  evaluated_use_cases: Array<{
    useCase: {
      id: string;
      title: string;
    };
    evaluation: {
      feasibility: { score: number; confidence: 'high' | 'medium' | 'low'; rationale: string };
      businessImpact: { score: number; confidence: 'high' | 'medium' | 'low'; rationale: string };
      technicalComplexity: { score: number; rationale: string };
      openQuestions?: string[];
      risks?: string[];
    };
  }> | null;
  ranking: {
    rankedUseCases: Array<{
      rank: number;
      useCase: { id: string };
      isTopFive: boolean;
      rankingRationale: string;
      compositeScore: number;
    }>;
    methodology: string;
    clientPriorities?: string[];
    scoringBreakdown?: {
      feasibilityWeight: number;
      businessImpactWeight: number;
      technicalComplexityWeight: number;
    };
  } | null;
}

async function migrateClient(result: PipelineResult): Promise<{ success: boolean; error?: string }> {
  const clientId = result.client_id;
  console.log(`  Processing client ${clientId}...`);

  try {
    // 1. Migrate extraction
    if (result.extraction) {
      console.log(`    - Migrating extraction...`);

      // Upsert extraction
      const { data: extraction, error: extError } = await supabase
        .from('extractions')
        .upsert(
          { client_id: clientId, summary: result.extraction.summary },
          { onConflict: 'client_id' }
        )
        .select('id')
        .single();

      if (extError) {
        return { success: false, error: `Extraction: ${extError.message}` };
      }

      const extractionId = extraction.id;

      // Delete existing child records
      await supabase.from('pain_points').delete().eq('extraction_id', extractionId);
      await supabase.from('processes').delete().eq('extraction_id', extractionId);
      await supabase.from('opportunities').delete().eq('extraction_id', extractionId);

      // Insert pain points
      if (result.extraction.painPoints.length > 0) {
        const painPointRows = result.extraction.painPoints.map((pp, index) => ({
          extraction_id: extractionId,
          title: pp.title,
          description: pp.description,
          severity: pp.severity,
          quote: pp.quote || null,
          sort_order: index,
        }));
        const { error } = await supabase.from('pain_points').insert(painPointRows);
        if (error) console.warn(`    ! Pain points warning: ${error.message}`);
      }

      // Insert processes
      if (result.extraction.processes.length > 0) {
        const processRows = result.extraction.processes.map((proc, index) => ({
          extraction_id: extractionId,
          name: proc.name,
          description: proc.description,
          steps: proc.steps || [],
          inefficiencies: proc.inefficiencies || [],
          sort_order: index,
        }));
        const { error } = await supabase.from('processes').insert(processRows);
        if (error) console.warn(`    ! Processes warning: ${error.message}`);
      }

      // Insert opportunities
      if (result.extraction.opportunities.length > 0) {
        const opportunityRows = result.extraction.opportunities.map((opp, index) => ({
          extraction_id: extractionId,
          title: opp.title,
          description: opp.description,
          impact: opp.impact,
          related_pain_points: opp.relatedPainPoints || [],
          sort_order: index,
        }));
        const { error } = await supabase.from('opportunities').insert(opportunityRows);
        if (error) console.warn(`    ! Opportunities warning: ${error.message}`);
      }

      console.log(`    - Extraction migrated (${result.extraction.painPoints.length} pain points, ${result.extraction.processes.length} processes, ${result.extraction.opportunities.length} opportunities)`);
    }

    // 2. Migrate use cases
    if (result.use_cases && result.use_cases.length > 0) {
      console.log(`    - Migrating ${result.use_cases.length} use cases...`);

      // Delete existing use cases for this client (cascade will delete evaluations/rankings)
      await supabase.from('client_use_cases').delete().eq('client_id', clientId);

      const useCaseRows = result.use_cases.map((uc, index) => ({
        client_id: clientId,
        use_case_id: uc.id,
        title: uc.title,
        description: uc.description,
        problem_statement: uc.problemStatement,
        ai_approach: uc.aiApproach,
        expected_benefit: uc.expectedBenefit,
        source_pain_points: uc.sourcePainPoints || [],
        source_processes: uc.sourceProcesses || [],
        source_opportunities: uc.sourceOpportunities || [],
        sort_order: index,
      }));

      const { data: insertedUseCases, error } = await supabase
        .from('client_use_cases')
        .insert(useCaseRows)
        .select('id, use_case_id');

      if (error) {
        return { success: false, error: `Use cases: ${error.message}` };
      }

      // Build mapping of use_case_id -> PK
      const useCaseMap = new Map<string, string>();
      for (const uc of insertedUseCases || []) {
        useCaseMap.set(uc.use_case_id, uc.id);
      }

      // 3. Migrate evaluations
      if (result.evaluated_use_cases && result.evaluated_use_cases.length > 0) {
        console.log(`    - Migrating ${result.evaluated_use_cases.length} evaluations...`);

        const evalRows = result.evaluated_use_cases
          .map((euc) => {
            const useCasePk = useCaseMap.get(euc.useCase.id);
            if (!useCasePk) return null;

            return {
              use_case_pk: useCasePk,
              feasibility_score: euc.evaluation.feasibility.score,
              feasibility_confidence: euc.evaluation.feasibility.confidence,
              feasibility_rationale: euc.evaluation.feasibility.rationale,
              business_impact_score: euc.evaluation.businessImpact.score,
              business_impact_confidence: euc.evaluation.businessImpact.confidence,
              business_impact_rationale: euc.evaluation.businessImpact.rationale,
              technical_complexity_score: euc.evaluation.technicalComplexity.score,
              technical_complexity_rationale: euc.evaluation.technicalComplexity.rationale,
              open_questions: euc.evaluation.openQuestions || [],
              risks: euc.evaluation.risks || [],
            };
          })
          .filter((row): row is NonNullable<typeof row> => row !== null);

        if (evalRows.length > 0) {
          const { error } = await supabase.from('use_case_evaluations').insert(evalRows);
          if (error) console.warn(`    ! Evaluations warning: ${error.message}`);
        }
      }

      // 4. Migrate rankings
      if (result.ranking && result.ranking.rankedUseCases) {
        console.log(`    - Migrating rankings...`);

        // Insert client ranking metadata
        const { error: metaError } = await supabase
          .from('client_rankings')
          .upsert(
            {
              client_id: clientId,
              methodology: result.ranking.methodology || '',
              client_priorities: result.ranking.clientPriorities || [],
              feasibility_weight: result.ranking.scoringBreakdown?.feasibilityWeight || 0.33,
              business_impact_weight: result.ranking.scoringBreakdown?.businessImpactWeight || 0.34,
              technical_complexity_weight: result.ranking.scoringBreakdown?.technicalComplexityWeight || 0.33,
            },
            { onConflict: 'client_id' }
          );

        if (metaError) console.warn(`    ! Ranking metadata warning: ${metaError.message}`);

        // Insert use case rankings
        const rankRows = result.ranking.rankedUseCases
          .map((ruc) => {
            const useCasePk = useCaseMap.get(ruc.useCase.id);
            if (!useCasePk) return null;

            return {
              use_case_pk: useCasePk,
              rank: ruc.rank,
              is_top_five: ruc.isTopFive,
              composite_score: ruc.compositeScore,
              ranking_rationale: ruc.rankingRationale,
            };
          })
          .filter((row): row is NonNullable<typeof row> => row !== null);

        if (rankRows.length > 0) {
          const { error } = await supabase.from('use_case_rankings').insert(rankRows);
          if (error) console.warn(`    ! Rankings warning: ${error.message}`);
        }
      }

      console.log(`    - Use cases migrated`);
    }

    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : 'Unknown error' };
  }
}

async function main() {
  console.log('='.repeat(60));
  console.log('Pipeline Results Migration: JSONB -> Normalized Tables');
  console.log('='.repeat(60));
  console.log('');

  // Load all pipeline_results
  console.log('Loading pipeline_results...');
  const { data: results, error } = await supabase
    .from('pipeline_results')
    .select('*');

  if (error) {
    console.error('Failed to load pipeline_results:', error.message);
    process.exit(1);
  }

  if (!results || results.length === 0) {
    console.log('No pipeline_results found. Nothing to migrate.');
    process.exit(0);
  }

  console.log(`Found ${results.length} pipeline_results to migrate.\n`);

  // Migrate each result
  let successCount = 0;
  let errorCount = 0;

  for (const result of results as PipelineResult[]) {
    const { success, error: migrateError } = await migrateClient(result);

    if (success) {
      successCount++;
      console.log(`  ✓ Client ${result.client_id} migrated successfully\n`);
    } else {
      errorCount++;
      console.error(`  ✗ Client ${result.client_id} failed: ${migrateError}\n`);
    }
  }

  // Summary
  console.log('='.repeat(60));
  console.log('Migration Summary');
  console.log('='.repeat(60));
  console.log(`Total:   ${results.length}`);
  console.log(`Success: ${successCount}`);
  console.log(`Errors:  ${errorCount}`);

  if (errorCount > 0) {
    console.log('\nSome migrations failed. Check the logs above for details.');
    process.exit(1);
  }

  console.log('\nMigration completed successfully!');
}

main().catch((error) => {
  console.error('Migration script failed:', error);
  process.exit(1);
});
