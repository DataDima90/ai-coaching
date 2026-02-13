import { NextRequest, NextResponse } from 'next/server';
import { createSession, listSessions, getRecentSessions } from '@/lib/db/sessions';

export const dynamic = 'force-dynamic';

// GET /api/sessions - List sessions
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit');
    const clientId = searchParams.get('clientId');
    const includeArchived = searchParams.get('includeArchived') === 'true';
    const recent = searchParams.get('recent') === 'true';

    if (recent) {
      const sessions = await getRecentSessions(5);
      return NextResponse.json({ sessions });
    }

    const sessions = await listSessions({
      limit: limit ? parseInt(limit, 10) : 50,
      clientId: clientId ?? undefined,
      includeArchived,
    });

    return NextResponse.json({ sessions });
  } catch (error) {
    console.error('Failed to list sessions:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to list sessions' },
      { status: 500 }
    );
  }
}

// POST /api/sessions - Create new session
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { clientId, title } = body;

    const session = await createSession({
      client_id: clientId,
      title,
    });

    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    console.error('Failed to create session:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create session' },
      { status: 500 }
    );
  }
}
