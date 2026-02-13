import { AppShell } from '@/components/app-shell';
import { AgentTeamOverview } from '@/components/agents/agent-team-overview';

export default function AgentsPage() {
  return (
    <AppShell>
      <AgentTeamOverview />
    </AppShell>
  );
}
