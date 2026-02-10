'use server';

import { claude, EXTRACTION_SYSTEM_PROMPT, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { TranscriptInputSchema, ExtractionResultSchema } from '@/lib/schemas';
import { generateUseCases } from '@/lib/stages/generate';
import { evaluateUseCases } from '@/lib/stages/evaluate';
import { rankUseCases } from '@/lib/stages/rank';
import { PipelineState, CompletedStages, RankedUseCase } from '@/types/pipeline';
import { ExtractionResult } from '@/types/insights';

async function runExtraction(transcript: string): Promise<ExtractionResult> {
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
    console.error('Extraction validation error:', parsed.error);
    throw new Error('Extraction validation failed');
  }

  return parsed.data;
}

function makeErrorState(
  stage: string,
  message: string,
  completedStages: CompletedStages,
  transcript: string
): PipelineState {
  return {
    completedStages,
    currentStage: 'error',
    transcript,
    errors: { _form: [message], _stage: stage },
  };
}

function getApiErrorMessage(error: unknown): string | null {
  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status: number }).status;
    if (status === 429) return 'Service is busy. Please wait a moment and retry.';
    if (status === 401) return 'API configuration error. Please check your API key.';
  }
  return null;
}

export async function runPipeline(
  prevState: PipelineState | null,
  formData: FormData
): Promise<PipelineState> {
  // Determine transcript: from form (new run) or from prevState (retry)
  const formTranscript = formData.get('transcript') as string | null;
  const transcript = formTranscript || prevState?.transcript || '';

  // Validate transcript
  const validatedFields = TranscriptInputSchema.safeParse({ transcript });
  if (!validatedFields.success) {
    return {
      errors: { transcript: validatedFields.error.flatten().fieldErrors.transcript },
    };
  }

  const validTranscript = validatedFields.data.transcript;

  // Resume from previous completed stages if retrying
  const completed: CompletedStages = prevState?.completedStages ?? {};

  try {
    // --- Stage 1: Extraction (skip if already done) ---
    let extraction = completed.extraction;
    if (!extraction) {
      extraction = await runExtraction(validTranscript);
      completed.extraction = extraction;
    }

    // --- Stage 2: Generation (skip if already done) ---
    let useCases = completed.useCases;
    if (!useCases) {
      const result = await generateUseCases(extraction);
      if (!result.success || !result.data) {
        return makeErrorState('generation', 'Use case generation failed. Click "Retry" to resume from this stage.', completed, validTranscript);
      }
      useCases = result.data;
      completed.useCases = useCases;
    }

    // --- Stage 3: Evaluation (skip if already done) ---
    let evaluatedUseCases = completed.evaluatedUseCases;
    if (!evaluatedUseCases) {
      const result = await evaluateUseCases(useCases, extraction.summary);
      if (!result.success || !result.data) {
        return makeErrorState('evaluation', 'Use case evaluation failed. Click "Retry" to resume from this stage.', completed, validTranscript);
      }

      const evaluations = result.data;
      evaluatedUseCases = useCases.map((uc) => ({
        useCase: uc,
        evaluation: evaluations.find((e) => e.useCaseId === uc.id) ?? {
          useCaseId: uc.id,
          feasibility: { score: 5, confidence: 'low' as const, rationale: 'Not evaluated' },
          businessImpact: { score: 5, confidence: 'low' as const, rationale: 'Not evaluated' },
          technicalComplexity: { score: 5, confidence: 'low' as const, rationale: 'Not evaluated' },
          openQuestions: ['Evaluation data missing'],
          risks: ['Evaluation data missing'],
        },
      }));
      completed.evaluatedUseCases = evaluatedUseCases;
    }

    // --- Stage 4: Ranking (skip if already done) ---
    let ranking = completed.ranking;
    if (!ranking) {
      const result = await rankUseCases(evaluatedUseCases, extraction.summary);
      if (!result.success || !result.data) {
        return makeErrorState('ranking', 'Use case ranking failed. Click "Retry" to resume from this stage.', completed, validTranscript);
      }

      const rawRanking = result.data;
      const rankedUseCases: RankedUseCase[] = rawRanking.rankedUseCases.map((ranked) => {
        const euc = evaluatedUseCases!.find((e) => e.useCase.id === ranked.useCaseId);
        return {
          rank: ranked.rank,
          useCase: euc?.useCase ?? useCases![0],
          evaluation: euc?.evaluation ?? evaluatedUseCases![0].evaluation,
          isTopFive: ranked.isTopFive,
          rankingRationale: ranked.rankingRationale,
          compositeScore: ranked.compositeScore,
        };
      });

      ranking = {
        rankedUseCases,
        methodology: rawRanking.methodology,
        clientPriorities: rawRanking.clientPriorities,
        scoringBreakdown: rawRanking.scoringBreakdown,
      };
      completed.ranking = ranking;
    }

    // --- All stages complete ---
    return {
      success: true,
      completedStages: completed,
      currentStage: 'complete',
      transcript: validTranscript,
      data: {
        extraction,
        useCases,
        evaluatedUseCases,
        ranking,
      },
    };
  } catch (error) {
    console.error('Pipeline error:', error);
    const apiMsg = getApiErrorMessage(error);
    return {
      completedStages: completed,
      currentStage: 'error',
      transcript: validTranscript,
      errors: {
        _form: [apiMsg ?? 'Pipeline processing failed. Click "Retry" to resume.'],
      },
    };
  }
}
