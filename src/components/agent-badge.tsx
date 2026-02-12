'use client';

import { Badge } from '@/components/ui/badge';
import { AgentIdentity, AGENT_COLORS, AGENT_LABELS } from '@/types/chat';

interface AgentBadgeProps {
  agent: AgentIdentity;
}

export function AgentBadge({ agent }: AgentBadgeProps) {
  const color = AGENT_COLORS[agent];

  return (
    <Badge
      variant="outline"
      className="text-xs gap-1.5"
      style={{
        borderColor: `${color}30`, // 30% opacity for subtle border
      }}
    >
      <div
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span>{AGENT_LABELS[agent]}</span>
    </Badge>
  );
}
