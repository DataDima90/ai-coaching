import { loadResearch } from '@/lib/db/research';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const research = await loadResearch(id);
    return Response.json({ research });
  } catch (error) {
    console.error('Failed to load research:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load research' },
      { status: 500 }
    );
  }
}
