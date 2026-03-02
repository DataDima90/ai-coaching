import { NextRequest, NextResponse } from 'next/server';
import { loadStrategicOverview, hasFindingsNewerThanOverview } from '@/lib/db/gesamtbild';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: clientId } = await params;

  try {
    const overview = await loadStrategicOverview(clientId);
    if (!overview) {
      return NextResponse.json({ hasOverview: false });
    }

    const isOutdated = await hasFindingsNewerThanOverview(clientId);

    return NextResponse.json({
      hasOverview: true,
      isOutdated,
      overview,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load strategic overview' },
      { status: 500 }
    );
  }
}
