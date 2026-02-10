'use server';

import { claude, EXTRACTION_SYSTEM_PROMPT, CLAUDE_MODEL, MAX_TOKENS } from '@/lib/claude';
import { TranscriptInputSchema, ExtractionResultSchema } from '@/lib/schemas';
import { ExtractionState } from '@/types/insights';

export async function extractInsights(
  prevState: ExtractionState | null,
  formData: FormData
): Promise<ExtractionState> {
  try {
    // Extract transcript from form data
    const transcript = formData.get('transcript');

    // Validate input
    const validatedFields = TranscriptInputSchema.safeParse({ transcript });

    if (!validatedFields.success) {
      return {
        errors: {
          transcript: validatedFields.error.flatten().fieldErrors.transcript,
        },
      };
    }

    // Call Claude API with tool_choice for structured output
    const response = await claude.messages.create({
      model: CLAUDE_MODEL,
      max_tokens: MAX_TOKENS,
      system: EXTRACTION_SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `Analyze this interview transcript and extract structured insights:\n\n${validatedFields.data.transcript}`,
        },
      ],
      tools: [
        {
          name: 'extract_insights',
          description: 'Extract structured insights from the interview transcript',
          input_schema: {
            type: 'object',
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
                    steps: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                    inefficiencies: {
                      type: 'array',
                      items: { type: 'string' },
                    },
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
                    relatedPainPoints: {
                      type: 'array',
                      items: { type: 'string' },
                    },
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

    // Extract tool use result from response
    const toolUseBlock = response.content.find((block) => block.type === 'tool_use');

    if (!toolUseBlock || toolUseBlock.type !== 'tool_use') {
      console.error('No tool_use block found in response:', response.content);
      return {
        errors: {
          _form: ['Failed to extract insights. Please try again.'],
        },
      };
    }

    // Validate extracted result against schema
    const parsed = ExtractionResultSchema.safeParse(toolUseBlock.input);

    if (!parsed.success) {
      console.error('Validation error:', parsed.error);
      return {
        errors: {
          _form: ['Failed to parse extraction results. Please try again.'],
        },
      };
    }

    return {
      success: true,
      data: parsed.data,
    };
  } catch (error) {
    // Handle Anthropic API errors
    console.error('Extraction error:', error);

    if (error && typeof error === 'object' && 'status' in error) {
      const status = (error as { status: number }).status;

      if (status === 429) {
        return {
          errors: {
            _form: ['Service is busy. Please wait a moment and try again.'],
          },
        };
      }

      if (status === 401) {
        return {
          errors: {
            _form: ['API configuration error. Please check your API key.'],
          },
        };
      }
    }

    return {
      errors: {
        _form: ['Failed to extract insights. Please try again.'],
      },
    };
  }
}
