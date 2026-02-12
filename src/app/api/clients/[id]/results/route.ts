import { loadPipelineResults } from '@/lib/db/pipeline-results';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const results = await loadPipelineResults(id);

    return Response.json({ results });
  } catch (error) {
    console.error('Failed to load pipeline results:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load results' },
      { status: 500 }
    );
  }
}
