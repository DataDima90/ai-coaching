'use client';

import { Activity, Clock, FolderOpen, CalendarClock } from 'lucide-react';
import type { AgentStats, AgentProjectBreakdown } from '@/types/agent-profile';
import { cn } from '@/lib/utils';

interface AgentStatsBarProps {
  stats: AgentStats | null;
  projectBreakdown: AgentProjectBreakdown[];
}

export function AgentStatsBar({ stats, projectBreakdown }: AgentStatsBarProps) {
  const formatDuration = (ms: number | null) => {
    if (ms == null) return '—';
    if (ms < 1000) return `${Math.round(ms)}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}min`;
  };

  const formatRelativeTime = (dateString: string | null) => {
    if (!dateString) return '—';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'gerade eben';
    if (diffMins < 60) return `vor ${diffMins} Min.`;
    if (diffHours < 24) return `vor ${diffHours}h`;
    if (diffDays === 1) return 'gestern';
    if (diffDays < 7) return `vor ${diffDays} Tagen`;
    return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
  };

  const statItems = [
    {
      icon: Activity,
      value: stats?.totalPipelines ?? 0,
      label: 'Einsaetze',
      color: 'text-primary bg-primary/10 group-hover:bg-primary/20',
    },
    {
      icon: Clock,
      value: formatDuration(stats?.avgDurationMs ?? null),
      label: 'Ø Dauer',
      color: 'text-blue-600 dark:text-blue-400 bg-blue-500/10 group-hover:bg-blue-500/20',
    },
    {
      icon: FolderOpen,
      value: projectBreakdown.length,
      label: 'Projekte',
      color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 group-hover:bg-emerald-500/20',
    },
    {
      icon: CalendarClock,
      value: formatRelativeTime(stats?.lastActivity ?? null),
      label: 'Letzte Aktivitaet',
      color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10 group-hover:bg-amber-500/20',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {statItems.map((item, index) => (
        <div
          key={item.label}
          className={cn(
            'glass-card rounded-2xl p-5 border border-border group transition-all',
            'opacity-0 animate-fade-up',
            index === 0 && 'stagger-2',
            index === 1 && 'stagger-3',
            index === 2 && 'stagger-4',
            index === 3 && 'stagger-5',
          )}
        >
          <div className="flex items-center gap-3">
            <div className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors',
              item.color
            )}>
              <item.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xl font-semibold tabular-nums truncate">
                {item.value}
              </p>
              <p className="text-xs text-muted-foreground">{item.label}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
