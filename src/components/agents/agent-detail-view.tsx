'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Network,
  ScanSearch,
  Sparkles,
  BarChart3,
  ArrowUpDown,
  Globe,
  ChevronRight,
} from 'lucide-react';
import type { AgentId } from '@/types/agent';
import type { AgentStats, AgentProjectBreakdown, AgentActivityEntry, PaginatedResult } from '@/types/agent-profile';
import { AGENT_PROFILES } from '@/lib/agents/agent-profiles';
import { AGENT_THEME_CLASSES } from '@/components/agent-badge';
import { AgentStatsBar } from './agent-stats-bar';
import { AgentCapabilities } from './agent-capabilities';
import { AgentActivityHistory } from './agent-activity-history';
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

interface AgentDetailViewProps {
  agentId: AgentId;
}

export function AgentDetailView({ agentId }: AgentDetailViewProps) {
  const [stats, setStats] = useState<AgentStats | null>(null);
  const [projectBreakdown, setProjectBreakdown] = useState<AgentProjectBreakdown[]>([]);
  const [loading, setLoading] = useState(true);

  const profile = AGENT_PROFILES[agentId];
  const theme = AGENT_THEME_CLASSES[agentId];
  const Icon = ICON_MAP[profile.icon] ?? Network;

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch(`/api/agents/${agentId}`);
        if (response.ok) {
          const data = await response.json();
          setStats(data.stats ?? null);
          setProjectBreakdown(data.projectBreakdown ?? []);
        }
      } catch {
        // Non-critical — page renders without data
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [agentId]);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">Agent-Profil wird geladen...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden elegant-scrollbar relative">
      <main className="relative z-10 max-w-4xl mx-auto px-6 lg:px-8 py-8 space-y-6">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-sm text-muted-foreground opacity-0 animate-fade-up">
          <Link href="/dashboard/agents" className="hover:text-foreground transition-colors">
            Mein Team
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className={cn('font-medium', theme.text)}>{profile.name}</span>
        </nav>

        {/* Profile Header */}
        <div className="glass-card rounded-2xl border border-border p-6 opacity-0 animate-fade-up stagger-1">
          <div className="flex items-start gap-5">
            {/* Large Icon */}
            <div className={cn(
              'w-16 h-16 rounded-xl flex items-center justify-center shrink-0',
              `bg-gradient-to-br ${theme.gradient}`
            )}>
              <Icon className={cn('w-8 h-8', theme.text)} />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-semibold">{profile.name}</h1>
                <span className="text-lg text-muted-foreground">—</span>
                <span className="text-lg text-muted-foreground">{profile.role}</span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                {profile.description}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {profile.badges.map((badge) => (
                  <Badge
                    key={badge}
                    variant="outline"
                    className={cn('text-xs', theme.text, theme.border, theme.bg)}
                  >
                    {badge}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Stats Bar */}
        <AgentStatsBar stats={stats} projectBreakdown={projectBreakdown} />

        {/* Capabilities */}
        <div className="opacity-0 animate-fade-up stagger-5">
          <AgentCapabilities profile={profile} />
        </div>

        {/* Activity History */}
        <div className="opacity-0 animate-fade-up stagger-6">
          <AgentActivityHistory agentId={agentId} projectBreakdown={projectBreakdown} />
        </div>
      </main>
    </div>
  );
}
