import { deleteSource, getSource } from '@/lib/db/sources';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; sourceId: string }> }
) {
  try {
    const { sourceId } = await params;
    const source = await getSource(sourceId);
    if (!source) {
      return Response.json({ error: 'Quelle nicht gefunden' }, { status: 404 });
    }
    return Response.json({ content: source.content });
  } catch (error) {
    console.error('Failed to load source content:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Fehler beim Laden der Quelle' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; sourceId: string }> }
) {
  try {
    const { sourceId } = await params;
    await deleteSource(sourceId);
    return Response.json({ success: true });
  } catch (error) {
    console.error('Failed to delete source:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Quelle konnte nicht gelöscht werden' },
      { status: 500 }
    );
  }
}
