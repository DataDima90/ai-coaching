'use client';

import { useState, useEffect, useCallback } from 'react';
import { AGENT_PROFILES, AGENT_ORDER } from '@/lib/agents/agent-profiles';
import { AGENT_THEME_CLASSES } from '@/components/agent-badge';
import { AgentCard } from './agent-card';
import { Switch } from '@/components/ui/switch';
import { Shield, Zap } from 'lucide-react';
import type { AgentStats, AgentActivityEntry } from '@/types/agent-profile';
import type { AgentId } from '@/types/agent';
import { cn } from '@/lib/utils';

// Tool groupings for the autonomy settings UI
const TOOL_GROUPS = [
  {
    label: 'Pipeline',
    description: 'Analyse-Schritte',
    tools: [
      { name: 'extract_insights', label: 'Extraktion', agent: 'SCOUT' },
      { name: 'generate_use_cases', label: 'Use-Case-Generierung', agent: 'SPARK' },
      { name: 'evaluate_use_cases', label: 'Bewertung', agent: 'PRISM' },
      { name: 'rank_use_cases', label: 'Ranking', agent: 'COMPASS' },
    ],
  },
  {
    label: 'Quellen',
    description: 'Quellen-Verwaltung',
    tools: [
      { name: 'save_source', label: 'Quelle speichern', agent: 'ORION' },
      { name: 'delete_source', label: 'Quelle loeschen', agent: 'ORION' },
    ],
  },
  {
    label: 'Abfragen',
    description: 'Daten-Queries',
    tools: [
      { name: 'query_client_status', label: 'Client-Status', agent: 'ORION' },
      { name: 'query_pain_points', label: 'Pain Points', agent: 'ORION' },
      { name: 'query_processes', label: 'Prozesse', agent: 'ORION' },
      { name: 'query_opportunities', label: 'Opportunities', agent: 'ORION' },
      { name: 'query_use_cases', label: 'Use Cases', agent: 'ORION' },
      { name: 'get_dashboard_overview', label: 'Dashboard', agent: 'ORION' },
      { name: 'list_clients', label: 'Client-Liste', agent: 'ORION' },
      { name: 'control_panel', label: 'Panel-Steuerung', agent: 'ORION' },
    ],
  },
] as const;

export function AgentTeamOverview() {
  const [stats, setStats] = useState<AgentStats[]>([]);
  const [recentActivity, setRecentActivity] = useState<AgentActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [agentSettings, setAgentSettings] = useState<Record<string, boolean>>({});
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [updatingTools, setUpdatingTools] = useState<Set<string>>(new Set());

  // Load agent autonomy settings
  const loadSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/agents/settings');
      if (res.ok) {
        const data = await res.json();
        setAgentSettings(data.settings ?? {});
      }
    } catch {
      // Settings are optional
    } finally {
      setSettingsLoading(false);
    }
  }, []);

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
    loadSettings();
  }, [loadSettings]);

  // Toggle a single tool setting
  const toggleSetting = useCallback(async (toolName: string, requiresConfirmation: boolean) => {
    setUpdatingTools((prev) => new Set(prev).add(toolName));
    // Optimistic update
    setAgentSettings((prev) => ({ ...prev, [toolName]: requiresConfirmation }));
    try {
      const res = await fetch('/api/agents/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toolName, requiresConfirmation }),
      });
      if (!res.ok) {
        // Revert on failure
        setAgentSettings((prev) => ({ ...prev, [toolName]: !requiresConfirmation }));
      }
    } catch {
      // Revert on failure
      setAgentSettings((prev) => ({ ...prev, [toolName]: !requiresConfirmation }));
    } finally {
      setUpdatingTools((prev) => {
        const next = new Set(prev);
        next.delete(toolName);
        return next;
      });
    }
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

        {/* Autonomy Settings */}
        {!settingsLoading && (
          <div className="mb-10 opacity-0 animate-fade-up stagger-5">
            <div className="flex items-center gap-3 mb-4">
              <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                Autonomie-Einstellungen
              </h2>
              <div className="flex-1 h-px bg-border/50" />
            </div>

            <div className="glass-card rounded-2xl border border-border overflow-hidden">
              {TOOL_GROUPS.map((group, groupIdx) => (
                <div key={group.label}>
                  {/* Group Header */}
                  <div className={cn(
                    'px-5 py-3 flex items-center justify-between',
                    groupIdx > 0 && 'border-t border-border/50'
                  )}>
                    <div>
                      <span className="text-sm font-medium">{group.label}</span>
                      <span className="text-xs text-muted-foreground ml-2">{group.description}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Zap size={12} />
                      <span>Autonom</span>
                      <span className="mx-1 text-border">/</span>
                      <Shield size={12} />
                      <span>Bestaetigung</span>
                    </div>
                  </div>

                  {/* Tool Rows */}
                  {group.tools.map((tool) => {
                    const requiresConfirmation = agentSettings[tool.name] ?? false;
                    const isUpdating = updatingTools.has(tool.name);
                    return (
                      <div
                        key={tool.name}
                        className="flex items-center justify-between px-5 py-2.5 border-t border-border/30 hover:bg-muted/30 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono text-muted-foreground/60 w-14 shrink-0">{tool.agent}</span>
                          <span className="text-sm">{tool.label}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={cn(
                            'text-xs transition-colors',
                            requiresConfirmation ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'
                          )}>
                            {requiresConfirmation ? 'Bestaetigung' : 'Autonom'}
                          </span>
                          <Switch
                            checked={requiresConfirmation}
                            onCheckedChange={(checked) => toggleSetting(tool.name, checked)}
                            disabled={isUpdating}
                            className="data-[state=checked]:bg-amber-500"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <p className="text-xs text-muted-foreground/60 mt-2 px-1">
              Bei &quot;Bestaetigung&quot; fragt der Agent im Chat nach deiner Erlaubnis, bevor er die Aktion ausfuehrt.
            </p>
          </div>
        )}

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
