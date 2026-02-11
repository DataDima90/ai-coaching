import { claude, CLAUDE_MODEL, STAGE_MAX_TOKENS } from '@/lib/claude';
import { loadPipeline, updatePipelineStage, invalidateDownstreamStages } from '@/lib/db/pipelines';
import { saveRefinementMessage, loadRefinementHistory, RefinementStage } from '@/lib/db/refinement';
import { generateUseCases } from '@/lib/stages/generate';
import { ExtractionResultSchema, UseCaseGenerationResultSchema } from '@/lib/schemas';
import type Anthropic from '@anthropic-ai/sdk';

type RefinementEvent =
  | { type: 'assistant_message'; content: string }
  | { type: 'stage_updated'; stage: string; data: unknown }
  | { type: 'cascade_started'; stages: string[] }
  | { type: 'cascade_completed' }
  | { type: 'error'; message: string };

const REFINEMENT_PROMPTS: Record<RefinementStage, string> = {
  extraction: `You are the Extraction Specialist. You previously analyzed an interview transcript and extracted pain points, processes, and opportunities.

The user now has feedback about your extraction results. You can:
1. EXPLAIN your reasoning — why you identified certain items, why you may have missed others
2. UPDATE the extraction — if the user's feedback is valid, call the extract_insights tool with corrected results

Current extraction results are provided below. The user's message follows.
Respond in the same language as the extraction results (German or English).`,

  generation: `You are the Use Case Generation Specialist. You previously generated AI use cases based on extracted interview insights.

The user now has feedback about your generated use cases. You can:
1. EXPLAIN your reasoning — why you chose certain approaches, why certain pain points map to certain use cases
2. UPDATE the use cases — if the user's feedback is valid, call the generate_use_cases tool with corrected results

Current use cases are provided below. The user's message follows.
Respond in the same language as the use cases (German or English).`,
};

/**
 * Runs a refinement conversation with a specialist agent.
 * The specialist can explain or update its results based on user feedback.
 * Yields events for SSE streaming.
 */
export async function* refineStage(
  pipelineId: string,
  stage: RefinementStage,
  userMessage: string
): AsyncGenerator<RefinementEvent> {
  try {
    const pipeline = await loadPipeline(pipelineId);
    const history = await loadRefinementHistory(pipelineId, stage);

    // Save user message
    await saveRefinementMessage(pipelineId, stage, 'user', userMessage);

    // Build current data context
    let currentData: string;
    switch (stage) {
      case 'extraction':
        currentData = pipeline.extraction
          ? `Current extraction:\n${JSON.stringify(pipeline.extraction, null, 2)}`
          : 'No extraction results yet.';
        break;
      case 'generation':
        currentData = pipeline.use_cases
          ? `Current use cases:\n${JSON.stringify(pipeline.use_cases, null, 2)}`
          : 'No use cases generated yet.';
        break;
    }

    // Build conversation messages from history
    const messages: Anthropic.MessageParam[] = [];

    // Add context as first user message
    messages.push({
      role: 'user',
      content: `${currentData}\n\n---\n\nHere is the conversation so far and the user's latest message:`,
    });

    // Add conversation history
    for (const msg of history) {
      messages.push({
        role: msg.role === 'user' ? 'user' : 'assistant',
        content: msg.content,
      });
    }

    // Add the new user message
    messages.push({
      role: 'user',
      content: userMessage,
    });

    // Call the specialist in conversational mode (tool_choice: auto, not forced)
    const response = await claude.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: STAGE_MAX_TOKENS[stage === 'generation' ? 'generation' : 'extraction'],
      system: REFINEMENT_PROMPTS[stage],
      messages,
      tool_choice: { type: 'auto' },
      tools: getRefinementTools(stage),
    });

    // Process response
    let assistantText = '';
    let hasUpdate = false;

    for (const block of response.content) {
      if (block.type === 'text') {
        assistantText += block.text;
      } else if (block.type === 'tool_use') {
        // Specialist wants to update results
        hasUpdate = true;

        try {
          await applyRefinementUpdate(pipelineId, stage, block.input, pipeline);
          yield { type: 'stage_updated', stage, data: block.input };

          // Cascade downstream stages
          const downstreamStages = getDownstreamStages(stage);
          if (downstreamStages.length > 0) {
            yield { type: 'cascade_started', stages: downstreamStages };
            await invalidateDownstreamStages(pipelineId, stage);
            await runCascade(pipelineId, stage);
            yield { type: 'cascade_completed' };
          }
        } catch (err) {
          yield { type: 'error', message: err instanceof Error ? err.message : 'Failed to apply update' };
        }
      }
    }

    // Yield assistant message
    if (assistantText) {
      yield { type: 'assistant_message', content: assistantText };
    } else if (hasUpdate) {
      yield { type: 'assistant_message', content: 'Results updated based on your feedback.' };
      assistantText = 'Results updated based on your feedback.';
    }

    // Save assistant response
    await saveRefinementMessage(pipelineId, stage, 'assistant', assistantText || 'Results updated.');
  } catch (error) {
    yield {
      type: 'error',
      message: error instanceof Error ? error.message : 'Refinement error',
    };
  }
}

function getRefinementTools(stage: RefinementStage): Anthropic.Tool[] {
  // Each specialist gets access to its own structured output tool
  // tool_choice is "auto" so it can choose to explain OR update
  switch (stage) {
    case 'extraction':
      return [{
        name: 'update_extraction',
        description: 'Update the extraction results with corrected pain points, processes, and opportunities.',
        input_schema: {
          type: 'object',
          properties: {
            painPoints: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' }, severity: { type: 'string', enum: ['high', 'medium', 'low'] }, quote: { type: 'string' } }, required: ['title', 'description', 'severity'] } },
            processes: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, description: { type: 'string' }, steps: { type: 'array', items: { type: 'string' } }, inefficiencies: { type: 'array', items: { type: 'string' } } }, required: ['name', 'description', 'steps', 'inefficiencies'] } },
            opportunities: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, description: { type: 'string' }, impact: { type: 'string', enum: ['high', 'medium', 'low'] }, relatedPainPoints: { type: 'array', items: { type: 'string' } } }, required: ['title', 'description', 'impact', 'relatedPainPoints'] } },
            summary: { type: 'string' },
          },
          required: ['painPoints', 'processes', 'opportunities', 'summary'],
        },
      }];
    case 'generation':
      return [{
        name: 'update_use_cases',
        description: 'Update the generated use cases with corrections.',
        input_schema: {
          type: 'object',
          properties: {
            useCases: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' }, problemStatement: { type: 'string' }, aiApproach: { type: 'string' }, expectedBenefit: { type: 'string' }, sourcePainPoints: { type: 'array', items: { type: 'string' } }, sourceProcesses: { type: 'array', items: { type: 'string' } }, sourceOpportunities: { type: 'array', items: { type: 'string' } } }, required: ['id', 'title', 'description', 'problemStatement', 'aiApproach', 'expectedBenefit', 'sourcePainPoints', 'sourceProcesses', 'sourceOpportunities'] } },
          },
          required: ['useCases'],
        },
      }];
    default:
      return [];
  }
}

async function applyRefinementUpdate(
  pipelineId: string,
  stage: RefinementStage,
  data: unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  _pipeline: any
): Promise<void> {
  switch (stage) {
    case 'extraction': {
      const validated = ExtractionResultSchema.safeParse(data);
      if (!validated.success) throw new Error('Invalid extraction update');
      await updatePipelineStage(pipelineId, 'extraction', validated.data);
      break;
    }
    case 'generation': {
      const input = data as { useCases: unknown[] };
      const validated = UseCaseGenerationResultSchema.safeParse(input);
      if (!validated.success) throw new Error('Invalid use cases update');
      await updatePipelineStage(pipelineId, 'use_cases', validated.data.useCases);
      break;
    }
  }
}

function getDownstreamStages(stage: RefinementStage): string[] {
  const order = ['extraction', 'generation'];
  const index = order.indexOf(stage);
  return order.slice(index + 1);
}

/**
 * Re-runs all stages downstream of the refined stage.
 * Currently only generation can be downstream (when extraction is refined).
 */
async function runCascade(
  pipelineId: string,
  refinedStage: RefinementStage
): Promise<void> {
  const pipeline = await loadPipeline(pipelineId);

  const downstream = getDownstreamStages(refinedStage);

  for (const stage of downstream) {
    switch (stage) {
      case 'generation': {
        if (!pipeline.extraction) break;
        const result = await generateUseCases(pipeline.extraction);
        if (result.success && result.data) {
          await updatePipelineStage(pipelineId, 'use_cases', result.data);
        }
        break;
      }
    }
  }
}
