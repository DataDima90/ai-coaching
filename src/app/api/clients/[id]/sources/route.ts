import { loadSources } from '@/lib/db/sources';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const sources = await loadSources(id);

    return Response.json({ sources });
  } catch (error) {
    console.error('Failed to load sources:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load sources' },
      { status: 500 }
    );
  }
}
