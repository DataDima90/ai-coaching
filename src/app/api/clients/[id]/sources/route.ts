import { loadSourceSummaries, saveSource } from '@/lib/db/sources';
import type { SourceType } from '@/types/sources';

export const dynamic = 'force-dynamic';

const VALID_SOURCE_TYPES: SourceType[] = ['transcript', 'questionnaire', 'research', 'document', 'other'];

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const sources = await loadSourceSummaries(id);

    return Response.json({ sources });
  } catch (error) {
    console.error('Failed to load sources:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to load sources' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { type, name, content, metadata } = body;

    if (!type || !VALID_SOURCE_TYPES.includes(type)) {
      return Response.json(
        { error: `Ungueltiger Quellentyp. Erlaubt: ${VALID_SOURCE_TYPES.join(', ')}` },
        { status: 400 }
      );
    }
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return Response.json({ error: 'Name ist erforderlich' }, { status: 400 });
    }
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return Response.json({ error: 'Inhalt ist erforderlich' }, { status: 400 });
    }

    const source = await saveSource(id, type, name.trim(), content, metadata);
    return Response.json({ source }, { status: 201 });
  } catch (error) {
    console.error('Failed to save source:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Quelle konnte nicht gespeichert werden' },
      { status: 500 }
    );
  }
}
