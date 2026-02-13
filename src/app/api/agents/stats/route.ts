import { NextResponse } from 'next/server';
import { getAgentStats, getRecentActivity } from '@/lib/db/agent-stats';

export async function GET() {
  try {
    const [stats, recentActivity] = await Promise.all([
      getAgentStats(),
      getRecentActivity(10),
    ]);

    return NextResponse.json({ stats, recentActivity });
  } catch (error) {
    console.error('Failed to load agent stats:', error);
    return NextResponse.json({ stats: [], recentActivity: [] });
  }
}
