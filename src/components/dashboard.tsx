'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Briefcase, TrendingUp, Users, Sparkles, ArrowRight, ChevronRight } from 'lucide-react';
import { ClientWithBerater } from '@/types/client';
import { BeraterInfo } from '@/types/berater';
import { ClientCard } from '@/components/client-card';
import { CreateClientDialog } from '@/components/create-client-dialog';
import { Button } from '@/components/ui/button';
import { useAppShell } from '@/components/app-shell';
import { cn } from '@/lib/utils';

export function Dashboard() {
  const [clients, setClients] = useState<ClientWithBerater[]>([]);
  const [currentBerater, setCurrentBerater] = useState<BeraterInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const router = useRouter();
  const { setCurrentClientId } = useAppShell();

  useEffect(() => {
    fetchClients();
    fetchCurrentBerater();
  }, []);

  const fetchCurrentBerater = async () => {
    try {
      const response = await fetch('/api/berater/me');
      if (response.ok) {
        const data = await response.json();
        setCurrentBerater(data);
      }
    } catch {
      // Berater info is optional for display purposes
    }
  };

  const fetchClients = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/clients');
      if (!response.ok) {
        throw new Error(`Failed to fetch clients: ${response.statusText}`);
      }
      const data = await response.json();
      setClients(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load clients');
    } finally {
      setLoading(false);
    }
  };

  const handleClientCreated = (newClient: ClientWithBerater) => {
    setClients(prevClients => [newClient, ...prevClients]);
    setShowCreateDialog(false);
  };

  const handleClientSelect = (clientId: string) => {
    setCurrentClientId(clientId);
    router.push(`/clients/${clientId}`);
  };

  // Split clients into "mine" and "others"
  const meineKundenprojekte = clients.filter(
    (c) => currentBerater && c.assigned_berater_id === currentBerater.id
  );
  const alleKundenprojekte = clients.filter(
    (c) => !currentBerater || c.assigned_berater_id !== currentBerater.id
  );

  // Calculate stats
  const activeClients = clients.filter(c => c.is_active).length;
  const completedMilestones = clients.filter(c => c.current_milestone === 'umsetzung').length;

  // Find the most recently updated client (featured) - only from my projects
  const featuredClientId = meineKundenprojekte.length > 0
    ? meineKundenprojekte.reduce((latest, client) =>
        new Date(client.updated_at) > new Date(latest.updated_at) ? client : latest
      ).id
    : null;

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

  if (error) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center glass-card rounded-2xl p-8 border border-border shadow-xl max-w-md mx-4">
          <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">!</span>
          </div>
          <p className="text-destructive mb-4 font-medium">{error}</p>
          <Button onClick={fetchClients} variant="outline">
            Erneut versuchen
          </Button>
        </div>
      </div>
    );
  }

  // Get greeting based on time of day
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Guten Morgen';
    if (hour < 18) return 'Guten Tag';
    return 'Guten Abend';
  };

  // Get time since last activity
  const getLastActivity = () => {
    if (clients.length === 0) return null;
    const latestUpdate = clients.reduce((latest, client) =>
      new Date(client.updated_at) > new Date(latest.updated_at) ? client : latest
    );
    const diff = Date.now() - new Date(latestUpdate.updated_at).getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    if (days > 0) return `vor ${days} ${days === 1 ? 'Tag' : 'Tagen'}`;
    if (hours > 0) return `vor ${hours}h`;
    return 'gerade eben';
  };

  const isEmpty = clients.length === 0;

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden elegant-scrollbar relative">
      {/* Main Content */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 lg:px-8 py-8">
        {/* Hero Section — always visible */}
        <div className="mb-8 opacity-0 animate-fade-up">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                {getGreeting()}{currentBerater?.name ? `, ${currentBerater.name.split(' ')[0]}` : ''}
              </h1>
              <p className="text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
                {isEmpty ? (
                  <span>Willkommen in deinem AI Consultant Workspace</span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                      {activeClients} {activeClients === 1 ? 'aktives Kundenprojekt' : 'aktive Kundenprojekte'}
                    </span>
                    {getLastActivity() && (
                      <>
                        <span className="text-border">·</span>
                        <span>Letzte Aktivitaet {getLastActivity()}</span>
                      </>
                    )}
                  </>
                )}
              </p>
            </div>
            <Button
              onClick={() => setShowCreateDialog(true)}
              className="gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/30 hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{isEmpty ? 'Kundenprojekt anlegen' : 'Neues Kundenprojekt'}</span>
            </Button>
          </div>
        </div>

        {/* Stats Bar — always visible */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <button
            onClick={() => !isEmpty && router.push('/dashboard/kundenprojekte')}
            disabled={isEmpty}
            className={cn(
              'glass-card rounded-2xl p-5 border border-border opacity-0 animate-fade-up stagger-1 transition-all text-left group',
              isEmpty
                ? 'border-dashed'
                : 'hover:border-primary/30 hover:shadow-md hover:shadow-primary/5 hover:scale-[1.01] active:scale-[0.99]'
            )}
          >
            <div className="flex items-center gap-4">
              <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors', isEmpty ? 'bg-primary/5' : 'bg-primary/10 group-hover:bg-primary/20')}>
                <Users className={cn('w-5 h-5 transition-colors', isEmpty ? 'text-primary/40' : 'text-primary')} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={cn('text-2xl font-semibold tabular-nums', isEmpty && 'text-muted-foreground')}>{clients.length}</p>
                <p className="text-sm text-muted-foreground">Alle Kundenprojekte</p>
              </div>
              {!isEmpty && (
                <ChevronRight className="w-4 h-4 text-muted-foreground/0 group-hover:text-muted-foreground transition-all group-hover:translate-x-0.5" />
              )}
            </div>
          </button>
          <button
            onClick={() => !isEmpty && router.push('/dashboard/kundenprojekte?filter=aktiv')}
            disabled={isEmpty}
            className={cn(
              'glass-card rounded-2xl p-5 border border-border opacity-0 animate-fade-up stagger-2 transition-all text-left group',
              isEmpty
                ? 'border-dashed'
                : 'hover:border-accent/50 hover:shadow-md hover:shadow-accent/5 hover:scale-[1.01] active:scale-[0.99]'
            )}
          >
            <div className="flex items-center gap-4">
              <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors', isEmpty ? 'bg-accent/30' : 'bg-accent group-hover:bg-accent/80')}>
                <TrendingUp className={cn('w-5 h-5 transition-colors', isEmpty ? 'text-accent-foreground/40' : 'text-accent-foreground')} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={cn('text-2xl font-semibold tabular-nums', isEmpty && 'text-muted-foreground')}>{activeClients}</p>
                <p className="text-sm text-muted-foreground">Aktive Kundenprojekte</p>
              </div>
              {!isEmpty && (
                <ChevronRight className="w-4 h-4 text-muted-foreground/0 group-hover:text-muted-foreground transition-all group-hover:translate-x-0.5" />
              )}
            </div>
          </button>
          <button
            onClick={() => !isEmpty && router.push('/dashboard/kundenprojekte?filter=abgeschlossen')}
            disabled={isEmpty}
            className={cn(
              'glass-card rounded-2xl p-5 border border-border opacity-0 animate-fade-up stagger-3 transition-all text-left group',
              isEmpty
                ? 'border-dashed'
                : 'hover:border-green-500/40 hover:shadow-md hover:shadow-green-500/5 hover:scale-[1.01] active:scale-[0.99]'
            )}
          >
            <div className="flex items-center gap-4">
              <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors', isEmpty ? 'bg-green-500/5 dark:bg-green-500/10' : 'bg-green-500/10 dark:bg-green-500/20 group-hover:bg-green-500/20 dark:group-hover:bg-green-500/30')}>
                <Sparkles className={cn('w-5 h-5 transition-colors', isEmpty ? 'text-green-600/40 dark:text-green-400/40' : 'text-green-600 dark:text-green-400')} />
              </div>
              <div className="flex-1 min-w-0">
                <p className={cn('text-2xl font-semibold tabular-nums', isEmpty && 'text-muted-foreground')}>{completedMilestones}</p>
                <p className="text-sm text-muted-foreground">Abgeschlossene Kundenprojekte</p>
              </div>
              {!isEmpty && (
                <ChevronRight className="w-4 h-4 text-muted-foreground/0 group-hover:text-muted-foreground transition-all group-hover:translate-x-0.5" />
              )}
            </div>
          </button>
        </div>

        {/* Projects Section Header — always visible */}
        <div className="flex items-center gap-3 mb-4 opacity-0 animate-fade-up stagger-4">
          <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
            Meine Kundenprojekte
          </h2>
          <div className="flex-1 h-px bg-border/50" />
        </div>

        {isEmpty ? (
          /* Onboarding Card */
          <div className="opacity-0 animate-fade-up stagger-5">
            <button
              onClick={() => setShowCreateDialog(true)}
              className="w-full group glass-card rounded-2xl border-2 border-dashed border-border hover:border-primary/40 p-8 sm:p-10 transition-all hover:shadow-lg hover:shadow-primary/5 text-left"
            >
              <div className="flex flex-col sm:flex-row items-start gap-6">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center shrink-0 group-hover:from-primary/30 group-hover:to-primary/10 transition-colors">
                  <Briefcase className="w-7 h-7 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-semibold mb-2 group-hover:text-primary transition-colors">
                    Erstes Kundenprojekt starten
                  </h3>
                  <p className="text-muted-foreground leading-relaxed mb-4">
                    Lege ein neues Kundenprojekt an — von der Erstaufnahme ueber Interviews
                    und Workshops bis hin zur fertigen KI-Strategie und Roadmap.
                    Dein AI Consultant unterstuetzt dich dabei in jeder Phase.
                  </p>
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-primary group-hover:gap-3 transition-all">
                    Kundenprojekt anlegen
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </button>
          </div>
        ) : (
          <>
            {/* My Projects */}
            {meineKundenprojekte.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 mb-10">
                {meineKundenprojekte.map((client, index) => (
                  <div
                    key={client.id}
                    className={cn(
                      'opacity-0 animate-fade-up',
                      index === 0 && 'stagger-5',
                      index === 1 && 'stagger-6',
                      index > 1 && 'stagger-6'
                    )}
                    style={index > 1 ? { animationDelay: `${0.3 + (index - 1) * 0.05}s` } : undefined}
                  >
                    <ClientCard
                      client={client}
                      onNavigate={handleClientSelect}
                      isFeatured={client.id === featuredClientId}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="glass-card rounded-2xl border border-dashed border-border p-6 mb-10 text-center opacity-0 animate-fade-up stagger-5">
                <p className="text-muted-foreground text-sm">Noch keine Kundenprojekte zugewiesen</p>
              </div>
            )}

            {/* All Projects Section (read-only) */}
            {alleKundenprojekte.length > 0 && (
              <>
                <div className="flex items-center gap-3 mb-4 opacity-0 animate-fade-up stagger-4">
                  <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                    Alle Kundenprojekte
                  </h2>
                  <div className="flex-1 h-px bg-border/50" />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  {alleKundenprojekte.map((client, index) => (
                    <div
                      key={client.id}
                      className={cn(
                        'opacity-0 animate-fade-up',
                        index === 0 && 'stagger-5',
                        index === 1 && 'stagger-6',
                        index > 1 && 'stagger-6'
                      )}
                      style={index > 1 ? { animationDelay: `${0.3 + (index - 1) * 0.05}s` } : undefined}
                    >
                      <ClientCard
                        client={client}
                        onNavigate={handleClientSelect}
                        isReadOnly={true}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </main>

      {/* Create Client Dialog */}
      <CreateClientDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onClientCreated={handleClientCreated}
      />
    </div>
  );
}
