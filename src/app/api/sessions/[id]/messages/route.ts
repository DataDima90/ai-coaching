import { NextRequest, NextResponse } from 'next/server';
import { loadMessagesBySession } from '@/lib/db/messages';
import { getSession } from '@/lib/db/sessions';

export const dynamic = 'force-dynamic';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/sessions/[id]/messages - Get messages for a session
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

    // Verify session exists
    const session = await getSession(id);
    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    const messages = await loadMessagesBySession(id);

    return NextResponse.json({ messages, session });
  } catch (error) {
    console.error('Failed to load session messages:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load messages' },
      { status: 500 }
    );
  }
}
