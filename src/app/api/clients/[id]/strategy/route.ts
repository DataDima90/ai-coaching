import { NextRequest, NextResponse } from 'next/server';
import { loadStrategyResult, hasOverviewNewerThanStrategy } from '@/lib/db/strategy';

export const dynamic = 'force-dynamic';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: clientId } = await params;

  try {
    const strategy = await loadStrategyResult(clientId);
    if (!strategy) {
      return NextResponse.json({ hasData: false });
    }

    const isOutdated = await hasOverviewNewerThanStrategy(clientId);

    return NextResponse.json({
      hasData: true,
      isOutdated,
      data: strategy,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to load strategy' },
      { status: 500 }
    );
  }
}
