import { NextRequest } from 'next/server';
import { TranscriptInputSchema } from '@/lib/schemas';
import { runCoordinatorLoop } from '@/lib/agents/coordinator';
import { CompletedStages } from '@/types/pipeline';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/**
 * SSE Route Handler for Phase 3 coordinator-based pipeline.
 * Streams activity log events and checkpoint states in real-time.
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body = await request.json();
    const { transcript, completedStages } = body as {
      transcript: string;
      completedStages?: CompletedStages;
    };

    // Validate transcript
    const validation = TranscriptInputSchema.safeParse({ transcript });
    if (!validation.success) {
      return Response.json(
        {
          error: 'Invalid transcript',
          details: validation.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const validTranscript = validation.data.transcript;

    // Create SSE stream
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          // Run coordinator loop and stream events
          for await (const event of runCoordinatorLoop(
            validTranscript,
            completedStages
          )) {
            const data = `data: ${JSON.stringify(event)}\n\n`;
            controller.enqueue(encoder.encode(data));
          }

          controller.close();
        } catch (error) {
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
