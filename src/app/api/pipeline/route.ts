import { NextRequest } from 'next/server';
import { TranscriptInputSchema, CompletedStagesSchema } from '@/lib/schemas';
import { runCoordinatorLoop } from '@/lib/agents/coordinator';
import { createPipeline } from '@/lib/db/pipelines';

export const dynamic = 'force-dynamic';
export const maxDuration = 900;

/**
 * SSE Route Handler for Phase 3 coordinator-based pipeline.
 * Streams activity log events and checkpoint states in real-time.
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();

    // Validate transcript
    const transcriptValidation = TranscriptInputSchema.safeParse({ transcript: body.transcript });
    if (!transcriptValidation.success) {
      return Response.json(
        {
          error: 'Invalid transcript',
          details: transcriptValidation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    // Validate completedStages if provided
    const stagesValidation = CompletedStagesSchema.safeParse(body.completedStages);
    if (!stagesValidation.success) {
      return Response.json(
        {
          error: 'Invalid checkpoint data',
          details: stagesValidation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const validTranscript = transcriptValidation.data.transcript;
    const validCompletedStages = stagesValidation.data;

    // Use request signal for client disconnect detection
    const signal = request.signal;

    // Create pipeline record in Supabase
    const pipelineId = await createPipeline(validTranscript);

    // Create SSE stream
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        // Emit pipeline ID as first event
        const idEvent = `data: ${JSON.stringify({ type: 'pipeline_created', pipelineId })}\n\n`;
        controller.enqueue(encoder.encode(idEvent));

        try {
          // Run coordinator loop and stream events
          for await (const event of runCoordinatorLoop(
            validTranscript,
            validCompletedStages,
            signal,
            pipelineId
          )) {
            // Stop streaming if client disconnected
            if (signal.aborted) {
              controller.close();
              return;
            }

            const data = `data: ${JSON.stringify(event)}\n\n`;
            controller.enqueue(encoder.encode(data));
          }

          controller.close();
        } catch (error) {
          // Don't log abort errors
          if (signal.aborted) {
            controller.close();
            return;
          }
          console.error('SSE stream error:', error);
          const errorEvent = {
            type: 'error',
            message:
              error instanceof Error ? error.message : 'Unknown stream error',
          };
          const data = `data: ${JSON.stringify(errorEvent)}\n\n`;
          controller.enqueue(encoder.encode(data));
          controller.close();
        }
      },
    });

    // Return SSE response with proper headers
    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'Content-Encoding': 'none',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (error) {
    console.error('Pipeline API error:', error);
    return Response.json(
      {
        error: 'Failed to process request',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
