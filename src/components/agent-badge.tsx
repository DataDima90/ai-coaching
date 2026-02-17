'use client';

import type { AgentId } from '@/types/agent';
import {
  Network,
  ScanSearch,
  Sparkles,
  BarChart3,
  ArrowUpDown,
  Globe,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Theme classes for all 6 agents (including synthesizer)
export const AGENT_THEME_CLASSES: Record<AgentId, {
  text: string;
  border: string;
  dot: string;
  bg: string;
  gradient: string;
  avatarBg: string;
  avatarRing: string;
  glowColor: string;
}> = {
  coordinator: {
    text: 'text-primary',
    border: 'border-primary/30',
    dot: 'bg-primary',
    bg: 'bg-primary/10',
    gradient: 'from-primary/20 to-primary/5',
    avatarBg: 'bg-gradient-to-br from-primary/25 to-primary/10',
    avatarRing: 'ring-primary/20',
    glowColor: 'shadow-primary/25',
  },
  extractor: {
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-500/30',
    dot: 'bg-blue-600 dark:bg-blue-400',
    bg: 'bg-blue-500/10',
    gradient: 'from-blue-500/20 to-blue-500/5',
    avatarBg: 'bg-gradient-to-br from-blue-500/25 to-blue-500/10',
    avatarRing: 'ring-blue-500/20',
    glowColor: 'shadow-blue-500/25',
  },
  generator: {
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-500/30',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
    bg: 'bg-emerald-500/10',
    gradient: 'from-emerald-500/20 to-emerald-500/5',
    avatarBg: 'bg-gradient-to-br from-emerald-500/25 to-emerald-500/10',
    avatarRing: 'ring-emerald-500/20',
    glowColor: 'shadow-emerald-500/25',
  },
  evaluator: {
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-500/30',
    dot: 'bg-amber-600 dark:bg-amber-400',
    bg: 'bg-amber-500/10',
    gradient: 'from-amber-500/20 to-amber-500/5',
    avatarBg: 'bg-gradient-to-br from-amber-500/25 to-amber-500/10',
    avatarRing: 'ring-amber-500/20',
    glowColor: 'shadow-amber-500/25',
  },
  ranker: {
    text: 'text-rose-600 dark:text-rose-400',
    border: 'border-rose-500/30',
    dot: 'bg-rose-600 dark:bg-rose-400',
    bg: 'bg-rose-500/10',
    gradient: 'from-rose-500/20 to-rose-500/5',
    avatarBg: 'bg-gradient-to-br from-rose-500/25 to-rose-500/10',
    avatarRing: 'ring-rose-500/20',
    glowColor: 'shadow-rose-500/25',
  },
  researcher: {
    text: 'text-cyan-600 dark:text-cyan-400',
    border: 'border-cyan-500/30',
    dot: 'bg-cyan-600 dark:bg-cyan-400',
    bg: 'bg-cyan-500/10',
    gradient: 'from-cyan-500/20 to-cyan-500/5',
    avatarBg: 'bg-gradient-to-br from-cyan-500/25 to-cyan-500/10',
    avatarRing: 'ring-cyan-500/20',
    glowColor: 'shadow-cyan-500/25',
  },
  synthesizer: {
    text: 'text-violet-600 dark:text-violet-400',
    border: 'border-violet-500/30',
    dot: 'bg-violet-600 dark:bg-violet-400',
    bg: 'bg-violet-500/10',
    gradient: 'from-violet-500/20 to-violet-500/5',
    avatarBg: 'bg-gradient-to-br from-violet-500/25 to-violet-500/10',
    avatarRing: 'ring-violet-500/20',
    glowColor: 'shadow-violet-500/25',
  },
};

// Agent persona names
const AGENT_NAMES: Record<AgentId, string> = {
  coordinator: 'ORION',
  researcher: 'VEGA',
  extractor: 'SCOUT',
  generator: 'SPARK',
  evaluator: 'PRISM',
  ranker: 'COMPASS',
  synthesizer: 'ATLAS',
};

// Agent role labels (short)
const AGENT_ROLES: Record<AgentId, string> = {
  coordinator: 'Teamleitung',
  researcher: 'Rechercheur',
  extractor: 'Analyst',
  generator: 'Ideengeber',
  evaluator: 'Bewerter',
  ranker: 'Stratege',
  synthesizer: 'Synthesizer',
};

// Agent Lucide icons
const AGENT_ICONS: Record<AgentId, React.ComponentType<{ className?: string; size?: number }>> = {
  coordinator: Network,
  researcher: Globe,
  extractor: ScanSearch,
  generator: Sparkles,
  evaluator: BarChart3,
  ranker: ArrowUpDown,
  synthesizer: Globe,
};

interface AgentBadgeProps {
  agent: AgentId;
  /** Compact mode: avatar icon only. Used as message-row avatar */
  compact?: boolean;
  /** Name-only mode: just name+role text, no avatar icon */
  nameOnly?: boolean;
  /** Show active glow + pulsing dot (streaming state) */
  isActive?: boolean;
}

export function AgentBadge({ agent, compact = false, nameOnly = false, isActive = false }: AgentBadgeProps) {
  const classes = AGENT_THEME_CLASSES[agent];
  const Icon = AGENT_ICONS[agent];
  const name = AGENT_NAMES[agent];
  const role = AGENT_ROLES[agent];

  // Name-only: inline text label
  if (nameOnly) {
    return (
      <div className="flex items-baseline gap-1.5">
        <span className={cn(
          'text-[11px] font-bold tracking-wider uppercase',
          classes.text,
        )}>
          {name}
        </span>
        <span className="text-[10px] text-muted-foreground font-medium">
          {role}
        </span>
      </div>
    );
  }

  // Compact avatar — floating beside the message
  if (compact) {
    return (
      <div className={cn(
        'relative w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
        'ring-1 transition-all duration-300',
        classes.avatarBg,
        classes.avatarRing,
        isActive && [classes.glowColor, 'shadow-lg'],
      )}>
        <Icon className={cn('w-4 h-4', classes.text)} />
        {isActive && (
          <span className={cn(
            'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full',
            'ring-[2px] ring-background',
            classes.dot,
            'animate-pulse',
          )} />
        )}
      </div>
    );
  }

  // Full badge — avatar + name + role
  return (
    <div className="flex items-center gap-2.5">
      <div className={cn(
        'relative w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
        'ring-1 transition-all duration-300',
        classes.avatarBg,
        classes.avatarRing,
        isActive && [classes.glowColor, 'shadow-lg'],
      )}>
        <Icon className={cn('w-4 h-4', classes.text)} />
        {isActive && (
          <span className={cn(
            'absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full',
            'ring-[2px] ring-background',
            classes.dot,
            'animate-pulse',
          )} />
        )}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className={cn(
          'text-[11px] font-bold tracking-wider uppercase',
          classes.text,
        )}>
          {name}
        </span>
        <span className="text-[10px] text-muted-foreground font-medium">
          {role}
        </span>
      </div>
    </div>
  );
}
