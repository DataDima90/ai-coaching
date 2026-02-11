import { NextRequest } from 'next/server';
import { loadPipeline, deletePipeline } from '@/lib/db/pipelines';
import { loadActivityLog } from '@/lib/db/activity';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const pipeline = await loadPipeline(id);
    const activityLog = await loadActivityLog(id);
    return Response.json({ pipeline, activityLog });
  } catch (error) {
    console.error('Load pipeline error:', error);
    return Response.json(
      { error: 'Failed to load pipeline' },
      { status: 404 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    await deletePipeline(id);
    return Response.json({ success: true });
  } catch (error) {
    console.error('Delete pipeline error:', error);
    return Response.json(
      { error: 'Failed to delete pipeline' },
      { status: 500 }
    );
  }
}
