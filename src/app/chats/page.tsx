'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { MessageSquare, Building2, Archive, Search, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ChatSessionWithClient } from '@/types/chat';
import { AppShell } from '@/components/app-shell';

// Date grouping helpers
type DateGroup = 'today' | 'yesterday' | 'this_week' | 'last_week' | 'this_month' | 'older';

const DATE_GROUP_LABELS: Record<DateGroup, string> = {
  today: 'Heute',
  yesterday: 'Gestern',
  this_week: 'Diese Woche',
  last_week: 'Letzte Woche',
  this_month: 'Diesen Monat',
  older: 'Aelter',
};

function getDateGroup(dateString: string): DateGroup {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Today
  if (date.toDateString() === now.toDateString()) return 'today';

  // Yesterday
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'yesterday';

  // This week (within 7 days)
  if (diffDays < 7) return 'this_week';

  // Last week (within 14 days)
  if (diffDays < 14) return 'last_week';

  // This month
  if (date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear()) {
    return 'this_month';
  }

  return 'older';
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString('de-DE', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ChatsPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<ChatSessionWithClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);

  // Load sessions
  useEffect(() => {
    async function loadSessions() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        params.set('limit', '100');
        if (showArchived) params.set('includeArchived', 'true');

        const response = await fetch(`/api/sessions?${params}`);
        if (!response.ok) throw new Error('Failed to load sessions');

        const data = await response.json();
        setSessions(data.sessions ?? []);
      } catch (error) {
        console.error('Failed to load sessions:', error);
      } finally {
        setLoading(false);
      }
    }

    loadSessions();
  }, [showArchived]);

  // Filter by search
  const filteredSessions = useMemo(() => {
    if (!searchQuery.trim()) return sessions;

    const query = searchQuery.toLowerCase();
    return sessions.filter(
      (s) =>
        s.title?.toLowerCase().includes(query) ||
        s.client_name?.toLowerCase().includes(query)
    );
  }, [sessions, searchQuery]);

  // Group sessions by date
  const groupedSessions = useMemo(() => {
    const groups: Record<DateGroup, ChatSessionWithClient[]> = {
      today: [],
      yesterday: [],
      this_week: [],
      last_week: [],
      this_month: [],
      older: [],
    };

    for (const session of filteredSessions) {
      const group = getDateGroup(session.updated_at);
      groups[group].push(session);
    }

    return groups;
  }, [filteredSessions]);

  const handleSessionClick = (session: ChatSessionWithClient) => {
    // Navigate to client page if session has client, otherwise stay on dashboard
    if (session.client_id) {
      router.push(`/clients/${session.client_id}`);
    } else {
      router.push('/dashboard');
    }
  };

  const handleArchive = async (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    try {
      await fetch(`/api/sessions/${sessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_archived: true }),
      });
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
    } catch (error) {
      console.error('Failed to archive session:', error);
    }
  };

  const dateGroupOrder: DateGroup[] = ['today', 'yesterday', 'this_week', 'last_week', 'this_month', 'older'];

  return (
    <AppShell>
      <div className="h-full overflow-auto">
        <div className="max-w-4xl mx-auto px-6 py-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold mb-2">Chat-Historie</h1>
            <p className="text-muted-foreground">
              Alle bisherigen Konversationen mit dem AI Consultant
            </p>
          </div>

          {/* Search and Filters */}
          <div className="flex items-center gap-4 mb-6">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
              <Input
                placeholder="Chats durchsuchen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button
              variant={showArchived ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => setShowArchived(!showArchived)}
              className="gap-2"
            >
              <Archive size={16} />
              <span className="hidden sm:inline">Archivierte anzeigen</span>
            </Button>
          </div>

          {/* Sessions List */}
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-muted-foreground">Chats werden geladen...</div>
            </div>
          ) : filteredSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <div className="w-14 h-14 rounded-2xl bg-muted/50 flex items-center justify-center mb-4">
                <MessageSquare className="w-7 h-7 text-muted-foreground" />
              </div>
              <h2 className="text-lg font-semibold mb-2">
                {searchQuery ? 'Keine Ergebnisse' : 'Noch keine Chats'}
              </h2>
              <p className="text-muted-foreground max-w-md">
                {searchQuery
                  ? 'Versuche eine andere Suchanfrage.'
                  : 'Starte eine neue Konversation mit dem AI Consultant.'}
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {dateGroupOrder.map((group) => {
                const groupSessions = groupedSessions[group];
                if (groupSessions.length === 0) return null;

                return (
                  <div key={group}>
                    <div className="flex items-center gap-2 mb-3">
                      <Calendar size={14} className="text-muted-foreground" />
                      <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                        {DATE_GROUP_LABELS[group]}
                      </h2>
                      <span className="text-xs text-muted-foreground/50">
                        ({groupSessions.length})
                      </span>
                    </div>
                    <div className="space-y-2">
                      {groupSessions.map((session) => (
                        <div
                          key={session.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSessionClick(session)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSessionClick(session);
                            }
                          }}
                          className={cn(
                            'w-full flex items-center gap-4 p-4 rounded-lg border border-border/50 bg-background hover:bg-muted/50 transition-colors text-left group cursor-pointer',
                            session.is_archived && 'opacity-60'
                          )}
                        >
                          <div className="w-10 h-10 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
                            {session.client_name ? (
                              <Building2 size={18} className="text-primary" />
                            ) : (
                              <MessageSquare size={18} className="text-muted-foreground" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium truncate">
                                {session.title || 'Neuer Chat'}
                              </span>
                              {session.is_archived && (
                                <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                                  Archiviert
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              {session.client_name && (
                                <>
                                  <span className="font-medium text-foreground/70">
                                    {session.client_name}
                                  </span>
                                  <span>·</span>
                                </>
                              )}
                              <span>{formatDate(session.updated_at)}</span>
                            </div>
                          </div>
                          {!session.is_archived && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => handleArchive(e, session.id)}
                              title="Archivieren"
                            >
                              <Archive size={16} className="text-muted-foreground" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
