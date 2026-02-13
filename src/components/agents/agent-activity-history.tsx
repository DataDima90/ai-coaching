'use client';

import { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Filter } from 'lucide-react';
import type { AgentId } from '@/types/agent';
import type { AgentActivityEntry, PaginatedResult, AgentProjectBreakdown } from '@/types/agent-profile';
import { AGENT_THEME_CLASSES } from '@/components/agent-badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface AgentActivityHistoryProps {
  agentId: AgentId;
  projectBreakdown: AgentProjectBreakdown[];
}

export function AgentActivityHistory({ agentId, projectBreakdown }: AgentActivityHistoryProps) {
  const [page, setPage] = useState(1);
  const [clientFilter, setClientFilter] = useState<string>('');
  const [data, setData] = useState<PaginatedResult<AgentActivityEntry> | null>(null);
  const [loading, setLoading] = useState(true);

  const theme = AGENT_THEME_CLASSES[agentId];

  const fetchActivity = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: '20',
      });
      if (clientFilter) params.set('clientId', clientFilter);

      const response = await fetch(`/api/agents/${agentId}?${params}`);
      if (response.ok) {
        const json = await response.json();
        setData(json.activity);
      }
    } catch {
      // Activity loading is non-critical
    } finally {
      setLoading(false);
    }
  }, [agentId, page, clientFilter]);

  useEffect(() => {
    fetchActivity();
  }, [fetchActivity]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDuration = (ms?: number) => {
    if (ms == null) return '—';
    if (ms < 1000) return `${Math.round(ms)}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}min`;
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'tool_call': return 'Aufruf';
      case 'tool_result': return 'Ergebnis';
      case 'decision': return 'Entscheidung';
      case 'checkpoint': return 'Checkpoint';
      case 'error': return 'Fehler';
      default: return type;
    }
  };

  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 0;

  return (
    <div className="glass-card rounded-2xl border border-border">
      {/* Header + Filter */}
      <div className="px-5 py-4 border-b border-border/50 flex items-center justify-between gap-4">
        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
          Aktivitaets-Historie
        </h3>
        {projectBreakdown.length > 0 && (
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-muted-foreground" />
            <select
              value={clientFilter}
              onChange={(e) => { setClientFilter(e.target.value); setPage(1); }}
              className="text-sm bg-transparent border border-border/50 rounded-lg px-2 py-1 text-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
            >
              <option value="">Alle Projekte</option>
              {projectBreakdown.map((pb) => (
                <option key={pb.clientId} value={pb.clientId}>
                  {pb.clientName}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="px-5 py-8 text-center">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Wird geladen...</p>
        </div>
      ) : !data || data.data.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-sm text-muted-foreground">
            {clientFilter
              ? 'Keine Aktivitaeten fuer die gewaehlten Filter.'
              : 'Noch keine Aktivitaeten fuer diesen Agent.'}
          </p>
        </div>
      ) : (
        <>
          {/* Table header */}
          <div className="hidden sm:grid grid-cols-[120px_1fr_100px_80px_120px] gap-2 px-5 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider border-b border-border/30">
            <span>Datum</span>
            <span>Aktion</span>
            <span>Typ</span>
            <span>Dauer</span>
            <span>Projekt</span>
          </div>

          {/* Rows */}
          <div className="divide-y divide-border/30">
            {data.data.map((entry) => (
              <div
                key={entry.id}
                className="grid grid-cols-1 sm:grid-cols-[120px_1fr_100px_80px_120px] gap-1 sm:gap-2 px-5 py-3 text-sm hover:bg-muted/30 transition-colors"
              >
                <span className="text-muted-foreground tabular-nums text-xs sm:text-sm">
                  {formatDate(entry.timestamp)}
                </span>
                <span className="truncate">{entry.content}</span>
                <span>
                  <span className={cn(
                    'text-xs px-1.5 py-0.5 rounded-md',
                    entry.type === 'error'
                      ? 'bg-destructive/10 text-destructive'
                      : 'bg-muted text-muted-foreground'
                  )}>
                    {getTypeLabel(entry.type)}
                  </span>
                </span>
                <span className="text-muted-foreground tabular-nums text-xs sm:text-sm">
                  {formatDuration(entry.durationMs)}
                </span>
                <span className="text-xs text-muted-foreground truncate">
                  {entry.clientName ?? '—'}
                  {entry.beraterName && (
                    <span className="text-muted-foreground/50"> · {entry.beraterName}</span>
                  )}
                </span>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-5 py-3 border-t border-border/50 flex items-center justify-between">
              <span className="text-xs text-muted-foreground">
                Seite {page} von {totalPages} ({data.total} Eintraege)
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                  const pageNum = page <= 3 ? i + 1 : page - 2 + i;
                  if (pageNum > totalPages) return null;
                  return (
                    <Button
                      key={pageNum}
                      variant={pageNum === page ? 'default' : 'ghost'}
                      size="icon"
                      className="h-7 w-7 text-xs"
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  );
                })}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  disabled={!data.hasMore}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
