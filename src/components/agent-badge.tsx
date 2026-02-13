'use client';

import { Badge } from '@/components/ui/badge';
import { AgentIdentity, AGENT_LABELS } from '@/types/chat';

// Warm color palette matching the new theme
const AGENT_THEME_CLASSES: Record<AgentIdentity, { text: string; border: string; dot: string; bg: string }> = {
  coordinator: {
    text: 'text-primary',
    border: 'border-primary/30',
    dot: 'bg-primary',
    bg: 'bg-primary/10',
  },
  extractor: {
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500/30',
    dot: 'bg-blue-600 dark:bg-blue-400',
    bg: 'bg-blue-500/10',
  },
  generator: {
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
    bg: 'bg-emerald-500/10',
  },
  evaluator: {
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/30',
    dot: 'bg-amber-600 dark:bg-amber-400',
    bg: 'bg-amber-500/10',
  },
  ranker: {
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30',
    dot: 'bg-rose-600 dark:bg-rose-400',
    bg: 'bg-rose-500/10',
  },
};

interface AgentBadgeProps {
  agent: AgentIdentity;
}

export function AgentBadge({ agent }: AgentBadgeProps) {
  const classes = AGENT_THEME_CLASSES[agent];

  return (
    <Badge
      variant="outline"
      className={`text-xs gap-1.5 font-medium px-2 py-0.5 ${classes.text} ${classes.border} ${classes.bg}`}
    >
      <div className={`w-1.5 h-1.5 rounded-full ${classes.dot}`} />
      <span>{AGENT_LABELS[agent]}</span>
    </Badge>
  );
}
