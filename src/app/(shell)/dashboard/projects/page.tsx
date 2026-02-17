'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Users,
  TrendingUp,
  Sparkles,
  Search,
  Building2,
  ArrowUpDown,
  User,
  ChevronRight,
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';
import { ClientWithBerater, MILESTONE_LABELS, MilestoneStep } from '@/types/client';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useAppShell } from '@/components/app-shell';

type FilterType = 'alle' | 'aktiv' | 'abgeschlossen';
type SortField = 'name' | 'industry' | 'contact_name' | 'current_milestone' | 'updated_at';
type SortDir = 'asc' | 'desc';

const FILTER_CONFIG: Record<FilterType, { label: string; icon: typeof Users }> = {
  alle: { label: 'Alle', icon: Users },
  aktiv: { label: 'Aktiv', icon: TrendingUp },
  abgeschlossen: { label: 'Abgeschlossen', icon: Sparkles },
};

const MILESTONE_ORDER: Record<MilestoneStep, number> = {
  onboarding: 0,
  ws1: 1,
  ws2: 2,
  ws3: 3,
  umsetzung: 4,
};

function ProjectsContent() {
  const [clients, setClients] = useState<ClientWithBerater[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('updated_at');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clientDataVersion } = useAppShell();

  const activeFilter = (searchParams.get('filter') as FilterType) || 'alle';

  useEffect(() => {
    async function loadClients() {
      try {
        const response = await fetch('/api/clients');
        if (!response.ok) throw new Error('Failed to fetch');
        const data = await response.json();
        setClients(data);
      } catch {
        // Silently fail
      } finally {
        setLoading(false);
      }
    }
    loadClients();
  }, [clientDataVersion]);

  const filteredClients = useMemo(() => {
    let result = clients;

    // Apply status filter
    if (activeFilter === 'aktiv') {
      result = result.filter((c) => c.is_active);
    } else if (activeFilter === 'abgeschlossen') {
      result = result.filter((c) => c.current_milestone === 'umsetzung');
    }

    // Apply search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.industry?.toLowerCase().includes(q) ||
          c.contact_name?.toLowerCase().includes(q) ||
          c.berater_name?.toLowerCase().includes(q)
      );
    }

    // Apply sort
    result = [...result].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':
          cmp = a.name.localeCompare(b.name);
          break;
        case 'industry':
          cmp = (a.industry ?? '').localeCompare(b.industry ?? '');
          break;
        case 'contact_name':
          cmp = (a.contact_name ?? '').localeCompare(b.contact_name ?? '');
          break;
        case 'current_milestone':
          cmp = MILESTONE_ORDER[a.current_milestone] - MILESTONE_ORDER[b.current_milestone];
          break;
        case 'updated_at':
          cmp = new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [clients, activeFilter, searchQuery, sortField, sortDir]);

  const setFilter = (filter: FilterType) => {
    const params = new URLSearchParams(searchParams.toString());
    if (filter === 'alle') {
      params.delete('filter');
    } else {
      params.set('filter', filter);
    }
    const query = params.toString();
    router.replace(`/dashboard/projects${query ? `?${query}` : ''}`);
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">Wird geladen...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden elegant-scrollbar">
      <main className="max-w-6xl mx-auto px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8 opacity-0 animate-fade-up">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3 group"
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            Dashboard
          </Link>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-1">
            Kundenprojekte
          </h1>
          <p className="text-muted-foreground">
            {filteredClients.length} {filteredClients.length === 1 ? 'Projekt' : 'Projekte'}
            {activeFilter !== 'alle' && ` (${FILTER_CONFIG[activeFilter].label.toLowerCase()})`}
          </p>
        </div>

        {/* Filter Tabs + Search */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6 opacity-0 animate-fade-up stagger-1">
          <div className="flex gap-2">
            {(Object.entries(FILTER_CONFIG) as [FilterType, (typeof FILTER_CONFIG)[FilterType]][]).map(
              ([key, config]) => {
                const Icon = config.icon;
                const isActive = activeFilter === key;
                return (
                  <button
                    key={key}
                    onClick={() => setFilter(key)}
                    className={cn(
                      'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all',
                      'hover:scale-[1.02] active:scale-[0.98]',
                      isActive
                        ? 'bg-primary/10 text-primary border border-primary/20'
                        : 'bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {config.label}
                  </button>
                );
              }
            )}
          </div>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Suchen nach Name, Branche, Kontakt..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Table */}
        {filteredClients.length === 0 ? (
          <div className="text-center py-16 opacity-0 animate-fade-up stagger-2">
            <p className="text-muted-foreground">
              {searchQuery
                ? 'Keine Kundenprojekte gefunden.'
                : 'Keine Kundenprojekte in dieser Kategorie.'}
            </p>
          </div>
        ) : (
          <div className="glass-card rounded-2xl border border-border overflow-hidden opacity-0 animate-fade-up stagger-2">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent border-border">
                  <TableHead>
                    <button
                      onClick={() => toggleSort('name')}
                      className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Unternehmen
                      <ArrowUpDown className={cn('w-3 h-3', sortField === 'name' && 'text-primary')} />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      onClick={() => toggleSort('industry')}
                      className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Branche
                      <ArrowUpDown className={cn('w-3 h-3', sortField === 'industry' && 'text-primary')} />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      onClick={() => toggleSort('contact_name')}
                      className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Ansprechpartner
                      <ArrowUpDown className={cn('w-3 h-3', sortField === 'contact_name' && 'text-primary')} />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      onClick={() => toggleSort('current_milestone')}
                      className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Phase
                      <ArrowUpDown className={cn('w-3 h-3', sortField === 'current_milestone' && 'text-primary')} />
                    </button>
                  </TableHead>
                  <TableHead className="hidden lg:table-cell">
                    Berater
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    <button
                      onClick={() => toggleSort('updated_at')}
                      className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Aktualisiert
                      <ArrowUpDown className={cn('w-3 h-3', sortField === 'updated_at' && 'text-primary')} />
                    </button>
                  </TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClients.map((client) => {
                  const isComplete = client.current_milestone === 'umsetzung';
                  return (
                    <TableRow
                      key={client.id}
                      onClick={() => router.push(`/clients/${client.id}`)}
                      className="group cursor-pointer border-border hover:bg-muted/30 transition-colors"
                    >
                      {/* Company */}
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary/15 to-primary/5 flex items-center justify-center shrink-0 group-hover:from-primary/25 group-hover:to-primary/10 transition-colors">
                            <Building2 className="w-4 h-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium truncate group-hover:text-primary transition-colors">
                              {client.name}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      {/* Industry */}
                      <TableCell>
                        <Badge variant="secondary" className="text-xs font-normal">
                          {client.industry}
                        </Badge>
                      </TableCell>

                      {/* Contact */}
                      <TableCell>
                        {client.contact_name ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                              {client.contact_name}
                            </span>
                            {client.contact_role && (
                              <span className="text-xs text-muted-foreground pl-5">
                                {client.contact_role}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground/50">—</span>
                        )}
                      </TableCell>

                      {/* Milestone */}
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            'text-xs font-medium',
                            isComplete
                              ? 'border-green-500/30 text-green-600 dark:text-green-400 bg-green-500/5'
                              : 'border-primary/20 text-primary bg-primary/5'
                          )}
                        >
                          <span
                            className={cn(
                              'w-1.5 h-1.5 rounded-full mr-1.5 shrink-0',
                              isComplete ? 'bg-green-500' : 'bg-primary'
                            )}
                          />
                          {MILESTONE_LABELS[client.current_milestone]}
                        </Badge>
                      </TableCell>

                      {/* Berater */}
                      <TableCell className="hidden lg:table-cell">
                        {client.berater_name ? (
                          <span className="text-sm text-muted-foreground">
                            {client.berater_name}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground/50">—</span>
                        )}
                      </TableCell>

                      {/* Updated */}
                      <TableCell className="hidden md:table-cell">
                        <span className="text-sm text-muted-foreground tabular-nums">
                          {formatDate(client.updated_at)}
                        </span>
                      </TableCell>

                      {/* Arrow */}
                      <TableCell>
                        <ChevronRight className="w-4 h-4 text-muted-foreground/0 group-hover:text-muted-foreground transition-all group-hover:translate-x-0.5" />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </main>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={
      <div className="h-full flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm">Wird geladen...</p>
        </div>
      </div>
    }>
      <ProjectsContent />
    </Suspense>
  );
}
