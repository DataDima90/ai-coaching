import { notFound } from 'next/navigation';
import { AgentDetailView } from '@/components/agents/agent-detail-view';
import { AGENT_PROFILES } from '@/lib/agents/agent-profiles';
import type { AgentId } from '@/types/agent';

const VALID_AGENT_IDS = Object.keys(AGENT_PROFILES);

export default async function AgentDetailPage({
  params,
}: {
  params: Promise<{ agentId: string }>;
}) {
  const { agentId } = await params;

  if (!VALID_AGENT_IDS.includes(agentId)) {
    notFound();
  }

  return <AgentDetailView agentId={agentId as AgentId} />;
}
