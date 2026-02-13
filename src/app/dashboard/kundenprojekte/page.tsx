'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Users, TrendingUp, Sparkles, Search } from 'lucide-react';
import { ClientWithBerater } from '@/types/client';
import { ClientCard } from '@/components/client-card';
import { AppShell } from '@/components/app-shell';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

type FilterType = 'alle' | 'aktiv' | 'abgeschlossen';

const FILTER_CONFIG: Record<FilterType, { label: string; icon: typeof Users; colorClass: string }> = {
  alle: { label: 'Alle Kundenprojekte', icon: Users, colorClass: 'text-primary' },
  aktiv: { label: 'Aktive Kundenprojekte', icon: TrendingUp, colorClass: 'text-accent-foreground' },
  abgeschlossen: { label: 'Abgeschlossene Kundenprojekte', icon: Sparkles, colorClass: 'text-green-600 dark:text-green-400' },
};

function KundenprojekteContent() {
  const [clients, setClients] = useState<ClientWithBerater[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();
  const searchParams = useSearchParams();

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
  }, []);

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
          c.company_name.toLowerCase().includes(q) ||
          c.industry?.toLowerCase().includes(q) ||
          c.contact_name?.toLowerCase().includes(q)
      );
    }

    return result;
  }, [clients, activeFilter, searchQuery]);

  const setFilter = (filter: FilterType) => {
    const params = new URLSearchParams(searchParams.toString());
    if (filter === 'alle') {
      params.delete('filter');
    } else {
      params.set('filter', filter);
    }
    const query = params.toString();
    router.replace(`/dashboard/kundenprojekte${query ? `?${query}` : ''}`);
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
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mb-1">
            {FILTER_CONFIG[activeFilter].label}
          </h1>
          <p className="text-muted-foreground">
            {filteredClients.length} {filteredClients.length === 1 ? 'Kundenprojekt' : 'Kundenprojekte'}
          </p>
        </div>

        {/* Filter Tabs + Search */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-8 opacity-0 animate-fade-up stagger-1">
          <div className="flex gap-2">
            {(Object.entries(FILTER_CONFIG) as [FilterType, typeof FILTER_CONFIG[FilterType]][]).map(
              ([key, config]) => {
                const Icon = config.icon;
                const isActive = activeFilter === key;
                return (
                  <button
                    key={key}
                    onClick={() => setFilter(key)}
                    className={cn(
                      'flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer',
                      'hover:scale-[1.02] active:scale-[0.98]',
                      isActive
                        ? 'bg-primary/10 text-primary border border-primary/20'
                        : 'bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {config.label.replace('Kundenprojekte', '').trim() || 'Alle'}
                  </button>
                );
              }
            )}
          </div>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Suchen..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Results */}
        {filteredClients.length === 0 ? (
          <div className="text-center py-16 opacity-0 animate-fade-up stagger-2">
            <p className="text-muted-foreground">
              {searchQuery ? 'Keine Kundenprojekte gefunden.' : 'Keine Kundenprojekte in dieser Kategorie.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredClients.map((client, index) => (
              <div
                key={client.id}
                className={cn(
                  'opacity-0 animate-fade-up',
                  index === 0 && 'stagger-2',
                  index === 1 && 'stagger-3',
                  index > 1 && 'stagger-3'
                )}
                style={index > 1 ? { animationDelay: `${0.15 + index * 0.05}s` } : undefined}
              >
                <ClientCard
                  client={client}
                  onNavigate={(id) => router.push(`/clients/${id}`)}
                />
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function KundenprojektePage() {
  return (
    <AppShell>
      <KundenprojekteContent />
    </AppShell>
  );
}
