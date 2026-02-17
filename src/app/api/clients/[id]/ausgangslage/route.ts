import { loadFindings, loadDimensionSummaries } from '@/lib/db/ausgangslage';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const [findings, summaries] = await Promise.all([
      loadFindings(id),
      loadDimensionSummaries(id),
    ]);
    return Response.json({ findings, summaries });
  } catch (error) {
    console.error('Failed to load Ausgangslage data:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load Ausgangslage' },
      { status: 500 }
    );
  }
}
