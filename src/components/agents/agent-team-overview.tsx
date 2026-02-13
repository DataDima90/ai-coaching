'use client';

import { useState, useEffect } from 'react';
import { AGENT_PROFILES, AGENT_ORDER } from '@/lib/agents/agent-profiles';
import { AGENT_THEME_CLASSES } from '@/components/agent-badge';
import { AgentCard } from './agent-card';
import type { AgentStats, AgentActivityEntry } from '@/types/agent-profile';
import type { AgentId } from '@/types/agent';
import { cn } from '@/lib/utils';

export function AgentTeamOverview() {
  const [stats, setStats] = useState<AgentStats[]>([]);
  const [recentActivity, setRecentActivity] = useState<AgentActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch('/api/agents/stats');
        if (response.ok) {
          const data = await response.json();
          setStats(data.stats ?? []);
          setRecentActivity(data.recentActivity ?? []);
        }
      } catch {
        // Stats are optional — page renders without them
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const getStatsForAgent = (agentId: AgentId): AgentStats | null => {
    return stats.find((s) => s.agentId === agentId) ?? null;
  };

  const formatRelativeTime = (dateString: string) => {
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

  const teamLead = AGENT_PROFILES.coordinator;
  const specialists = AGENT_ORDER.filter((id) => id !== 'coordinator');

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">Team wird geladen...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden elegant-scrollbar relative">
      <main className="relative z-10 max-w-6xl mx-auto px-6 lg:px-8 py-8">
        {/* Hero Section */}
        <div className="mb-8 opacity-0 animate-fade-up">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Mein Agent-Team
          </h1>
          <p className="text-muted-foreground mt-1">
            Dein KI-Team analysiert Transkripte und generiert Use Cases. 6 spezialisierte Agents arbeiten fuer dich.
          </p>
        </div>

        {/* Team Lead Card */}
        <div className="mb-5 opacity-0 animate-fade-up stagger-1">
          <AgentCard profile={teamLead} stats={getStatsForAgent('coordinator')} />
        </div>

        {/* Specialist Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-10">
          {specialists.map((agentId, index) => (
            <div
              key={agentId}
              className={cn(
                'opacity-0 animate-fade-up',
                index === 0 && 'stagger-2',
                index === 1 && 'stagger-3',
                index >= 2 && 'stagger-4'
              )}
              style={index >= 2 ? { animationDelay: `${0.15 + index * 0.05}s` } : undefined}
            >
              <AgentCard
                profile={AGENT_PROFILES[agentId]}
                stats={getStatsForAgent(agentId)}
              />
            </div>
          ))}
        </div>

        {/* Recent Activity Feed */}
        {recentActivity.length > 0 && (
          <div className="opacity-0 animate-fade-up stagger-5">
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                Letzte Aktivitaeten
              </h2>
              <div className="flex-1 h-px bg-border/50" />
            </div>

            <div className="glass-card rounded-2xl border border-border divide-y divide-border/50">
              {recentActivity.slice(0, 10).map((entry) => {
                const agentProfile = AGENT_PROFILES[entry.agent];
                const theme = AGENT_THEME_CLASSES[entry.agent];

                return (
                  <div
                    key={entry.id}
                    className="flex items-center gap-3 px-5 py-3 text-sm"
                  >
                    <div className={cn('w-2 h-2 rounded-full shrink-0', theme.dot)} />
                    <span className={cn('font-medium shrink-0', theme.text)}>
                      {agentProfile?.name ?? entry.agent}
                    </span>
                    <span className="text-muted-foreground truncate flex-1">
                      {entry.content}
                    </span>
                    {entry.clientName && (
                      <span className="text-xs text-muted-foreground/70 shrink-0 hidden sm:block">
                        {entry.clientName}
                      </span>
                    )}
                    {entry.beraterName && (
                      <span className="text-xs text-muted-foreground/70 shrink-0 hidden sm:block">
                        {entry.beraterName}
                      </span>
                    )}
                    <span className="text-xs text-muted-foreground/50 shrink-0">
                      {formatRelativeTime(entry.timestamp)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty state when no activity */}
        {recentActivity.length === 0 && stats.length === 0 && (
          <div className="opacity-0 animate-fade-up stagger-5">
            <div className="glass-card rounded-2xl border border-dashed border-border p-8 text-center">
              <p className="text-muted-foreground">
                Noch keine Aktivitaeten. Starte dein erstes Projekt!
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
