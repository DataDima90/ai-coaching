import { listPipelines } from '@/lib/db/pipelines';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const pipelines = await listPipelines();
    return Response.json({ pipelines });
  } catch (error) {
    console.error('List pipelines error:', error);
    return Response.json(
      { error: 'Failed to list pipelines' },
      { status: 500 }
    );
  }
}
