import { NextRequest, NextResponse } from 'next/server';
import { getAgentStats, getAgentActivity, getAgentProjectBreakdown } from '@/lib/db/agent-stats';
import { AGENT_PROFILES } from '@/lib/agents/agent-profiles';
import type { AgentId } from '@/types/agent';

const VALID_AGENT_IDS = Object.keys(AGENT_PROFILES);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await params;

  if (!VALID_AGENT_IDS.includes(agentId)) {
    return NextResponse.json({ error: 'Invalid agent ID' }, { status: 404 });
  }

  const url = new URL(request.url);
  const page = parseInt(url.searchParams.get('page') ?? '1', 10);
  const pageSize = parseInt(url.searchParams.get('pageSize') ?? '20', 10);
  const clientId = url.searchParams.get('clientId') ?? undefined;
  const beraterName = url.searchParams.get('beraterName') ?? undefined;

  try {
    const [allStats, activity, projectBreakdown] = await Promise.all([
      getAgentStats(),
      getAgentActivity(agentId as AgentId, { page, pageSize, clientId, beraterName }),
      getAgentProjectBreakdown(agentId as AgentId),
    ]);

    const agentStats = allStats.find((s) => s.agentId === agentId) ?? null;

    return NextResponse.json({
      stats: agentStats,
      activity,
      projectBreakdown,
    });
  } catch (error) {
    console.error(`Failed to load agent data for ${agentId}:`, error);
    return NextResponse.json(
      { stats: null, activity: { data: [], total: 0, page: 1, pageSize: 20, hasMore: false }, projectBreakdown: [] }
    );
  }
}
