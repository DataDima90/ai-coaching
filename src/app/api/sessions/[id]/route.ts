import { NextRequest, NextResponse } from 'next/server';
import { getSession, updateSession, archiveSession, touchSession } from '@/lib/db/sessions';

export const dynamic = 'force-dynamic';

interface RouteParams {
  params: Promise<{ id: string }>;
}

// GET /api/sessions/[id] - Get session details
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const session = await getSession(id);

    if (!session) {
      return NextResponse.json({ error: 'Session not found' }, { status: 404 });
    }

    return NextResponse.json({ session });
  } catch (error) {
    console.error('Failed to get session:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to get session' },
      { status: 500 }
    );
  }
}

// PATCH /api/sessions/[id] - Update session
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { title, is_archived, touch } = body;

    // Touch-only update (just refresh updated_at)
    if (touch) {
      await touchSession(id);
      return NextResponse.json({ success: true });
    }

    // Archive shortcut
    if (is_archived === true) {
      await archiveSession(id);
      const session = await getSession(id);
      return NextResponse.json({ session });
    }

    // General update
    const session = await updateSession(id, { title, is_archived });
    return NextResponse.json({ session });
  } catch (error) {
    console.error('Failed to update session:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update session' },
      { status: 500 }
    );
  }
}
