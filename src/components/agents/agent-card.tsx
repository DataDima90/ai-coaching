'use client';

import { useRouter } from 'next/navigation';
import {
  Network,
  ScanSearch,
  Sparkles,
  BarChart3,
  ArrowUpDown,
  Globe,
  ArrowRight,
  Star,
} from 'lucide-react';
import type { AgentProfile, AgentStats } from '@/types/agent-profile';
import type { AgentId } from '@/types/agent';
import { AGENT_THEME_CLASSES } from '@/components/agent-badge';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Network,
  ScanSearch,
  Sparkles,
  BarChart3,
  ArrowUpDown,
  Globe,
};

interface AgentCardProps {
  profile: AgentProfile;
  stats: AgentStats | null;
}

export function AgentCard({ profile, stats }: AgentCardProps) {
  const router = useRouter();
  const theme = AGENT_THEME_CLASSES[profile.id];
  const Icon = ICON_MAP[profile.icon] ?? Network;

  const handleClick = () => {
    router.push(`/dashboard/agents/${profile.id}`);
  };

  const formatDuration = (ms: number | null) => {
    if (ms == null) return null;
    if (ms < 1000) return `${Math.round(ms)}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}min`;
  };

  const formatRelativeTime = (dateString: string | null) => {
    if (!dateString) return null;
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

  if (profile.isTeamLead) {
    return (
      <div
        onClick={handleClick}
        className={cn(
          'group relative rounded-2xl p-6 cursor-pointer transition-all duration-300',
          'glass-card border border-border',
          'hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 hover:-translate-y-1',
          'col-span-full',
          'before:absolute before:inset-0 before:rounded-2xl before:opacity-0 before:transition-opacity before:duration-300',
          'hover:before:opacity-100 before:bg-gradient-to-br before:from-primary/5 before:to-transparent'
        )}
      >
        {/* Team Lead Badge */}
        <div className="absolute -top-2 left-4 px-2.5 py-0.5 bg-primary text-primary-foreground text-[10px] font-medium uppercase tracking-wider rounded-full shadow-sm flex items-center gap-1">
          <Star size={9} />
          Team Lead
        </div>

        <div className="flex items-center gap-5 relative z-10 mt-1">
          {/* Icon */}
          <div className={cn(
            'w-14 h-14 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300',
            `bg-gradient-to-br ${theme.gradient}`,
            'group-hover:scale-105'
          )}>
            <Icon className={cn('w-7 h-7', theme.text)} />
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
              {profile.name}
            </h3>
            <p className="text-sm text-muted-foreground">{profile.role}</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {profile.badges.map((badge) => (
                <Badge
                  key={badge}
                  variant="secondary"
                  className="text-[10px] px-1.5 py-0 bg-secondary/80"
                >
                  {badge}
                </Badge>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div className="hidden sm:flex items-center gap-6 text-sm text-muted-foreground shrink-0">
            <div className="text-center">
              <p className="text-lg font-semibold text-foreground tabular-nums">
                {stats?.totalPipelines ?? 0}
              </p>
              <p className="text-xs">Einsaetze</p>
            </div>
            {stats?.avgDurationMs != null && (
              <div className="text-center">
                <p className="text-lg font-semibold text-foreground tabular-nums">
                  {formatDuration(stats.avgDurationMs)}
                </p>
                <p className="text-xs">Ø Dauer</p>
              </div>
            )}
            {stats?.lastActivity && (
              <div className="text-center">
                <p className="text-sm font-medium text-foreground">
                  {formatRelativeTime(stats.lastActivity)}
                </p>
                <p className="text-xs">Letzte Aktivitaet</p>
              </div>
            )}
          </div>

          {/* Arrow */}
          <div className="opacity-0 translate-x-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
              <ArrowRight className="w-4 h-4 text-primary" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Standard specialist card
  return (
    <div
      onClick={handleClick}
      className={cn(
        'group relative rounded-2xl p-5 cursor-pointer transition-all duration-300',
        'glass-card border border-border',
        'hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 hover:-translate-y-1',
        'before:absolute before:inset-0 before:rounded-2xl before:opacity-0 before:transition-opacity before:duration-300',
        'hover:before:opacity-100 before:bg-gradient-to-br before:from-primary/5 before:to-transparent'
      )}
    >
      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-start gap-3 mb-3">
          <div className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300',
            `bg-gradient-to-br ${theme.gradient}`,
            'group-hover:scale-105'
          )}>
            <Icon className={cn('w-5 h-5', theme.text)} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm group-hover:text-primary transition-colors">
              {profile.name}
            </h3>
            <p className="text-xs text-muted-foreground truncate">{profile.role}</p>
          </div>
        </div>

        {/* Badges */}
        <div className="flex flex-wrap gap-1 mb-3">
          {profile.badges.slice(0, 3).map((badge) => (
            <Badge
              key={badge}
              variant="secondary"
              className="text-[10px] px-1.5 py-0 bg-secondary/80"
            >
              {badge}
            </Badge>
          ))}
        </div>

        {/* Stats Footer */}
        <div className="pt-3 border-t border-border/50 text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
          <span className="tabular-nums font-medium">{stats?.totalPipelines ?? 0} Einsaetze</span>
          {stats?.avgDurationMs != null && (
            <>
              <span className="text-border">·</span>
              <span className="tabular-nums">Ø {formatDuration(stats.avgDurationMs)}</span>
            </>
          )}
          {stats?.lastActivity && (
            <>
              <span className="text-border">·</span>
              <span>{formatRelativeTime(stats.lastActivity)}</span>
            </>
          )}
        </div>
      </div>

      {/* Hover Arrow */}
      <div className="absolute bottom-4 right-4 opacity-0 translate-x-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300">
        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
          <ArrowRight className="w-3.5 h-3.5 text-primary" />
        </div>
      </div>
    </div>
  );
}
