import { deleteSource } from '@/lib/db/sources';

export const dynamic = 'force-dynamic';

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
      { error: error instanceof Error ? error.message : 'Quelle konnte nicht geloescht werden' },
      { status: 500 }
    );
  }
}
