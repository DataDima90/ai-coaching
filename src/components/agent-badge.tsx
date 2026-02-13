'use client';

import { Badge } from '@/components/ui/badge';
import type { AgentId } from '@/types/agent';

// Theme classes for all 6 agents (including synthesizer)
export const AGENT_THEME_CLASSES: Record<AgentId, {
  text: string;
  border: string;
  dot: string;
  bg: string;
  gradient: string;
}> = {
  coordinator: {
    text: 'text-primary',
    border: 'border-primary/30',
    dot: 'bg-primary',
    bg: 'bg-primary/10',
    gradient: 'from-primary/20 to-primary/5',
  },
  extractor: {
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500/30',
    dot: 'bg-blue-600 dark:bg-blue-400',
    bg: 'bg-blue-500/10',
    gradient: 'from-blue-500/20 to-blue-500/5',
  },
  generator: {
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
    bg: 'bg-emerald-500/10',
    gradient: 'from-emerald-500/20 to-emerald-500/5',
  },
  evaluator: {
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/30',
    dot: 'bg-amber-600 dark:bg-amber-400',
    bg: 'bg-amber-500/10',
    gradient: 'from-amber-500/20 to-amber-500/5',
  },
  ranker: {
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30',
    dot: 'bg-rose-600 dark:bg-rose-400',
    bg: 'bg-rose-500/10',
    gradient: 'from-rose-500/20 to-rose-500/5',
  },
  synthesizer: {
    text: 'text-violet-600 dark:text-violet-400',
    border: 'border-violet-500/30',
    dot: 'bg-violet-600 dark:bg-violet-400',
    bg: 'bg-violet-500/10',
    gradient: 'from-violet-500/20 to-violet-500/5',
  },
};

const AGENT_LABELS: Record<AgentId, string> = {
  coordinator: 'Coordinator',
  extractor: 'Extractor',
  generator: 'Generator',
  evaluator: 'Evaluator',
  ranker: 'Ranker',
  synthesizer: 'Synthesizer',
};

interface AgentBadgeProps {
  agent: AgentId;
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
