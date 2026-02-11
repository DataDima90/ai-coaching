import { NextRequest } from 'next/server';
import { refineStage } from '@/lib/agents/refinement';
import { z } from 'zod';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const RefineRequestSchema = z.object({
  stage: z.enum(['extraction', 'generation']),
  message: z.string().min(1).max(5000),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: pipelineId } = await params;
    const body = await request.json();

    const validation = RefineRequestSchema.safeParse(body);
    if (!validation.success) {
      return Response.json(
        { error: 'Invalid request', details: validation.error.flatten() },
        { status: 400 }
      );
    }

    const { stage, message } = validation.data;

    // Create SSE stream for refinement events
    const stream = new ReadableStream({
      async start(controller) {
        const encoder = new TextEncoder();

        try {
          for await (const event of refineStage(pipelineId, stage, message)) {
            const data = `data: ${JSON.stringify(event)}\n\n`;
            controller.enqueue(encoder.encode(data));
          }
          controller.close();
        } catch (error) {
          console.error('Refinement stream error:', error);
          const errorEvent = {
            type: 'error',
            message: error instanceof Error ? error.message : 'Unknown error',
          };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(errorEvent)}\n\n`));
          controller.close();
        }
      },
    });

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
    console.error('Refinement API error:', error);
    return Response.json(
      { error: 'Failed to process refinement request' },
      { status: 500 }
    );
  }
}
