import { saveTempContent, cleanupExpiredTempContent } from '@/lib/db/temp-content';

export const dynamic = 'force-dynamic';

/**
 * POST /api/temp-content
 * Pre-uploads large content (transcripts, documents) to temp storage.
 * Returns a tempId that the frontend sends to ORION as a reference.
 * This avoids sending 15,000+ words through the LLM.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { content, metadata } = body;

    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return Response.json({ error: 'content is required' }, { status: 400 });
    }

    const { id } = await saveTempContent(content, metadata);

    // Opportunistic cleanup of expired entries (non-blocking)
    cleanupExpiredTempContent().catch((err) =>
      console.error('Temp content cleanup failed:', err)
    );

    return Response.json({ tempId: id }, { status: 201 });
  } catch (error) {
    console.error('Failed to save temp content:', error);
    return Response.json(
      { error: error instanceof Error ? error.message : 'Failed to save temp content' },
      { status: 500 }
    );
  }
}
