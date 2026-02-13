'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Briefcase, TrendingUp, Users, Sparkles } from 'lucide-react';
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

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden elegant-scrollbar relative">
      {/* Main Content */}
      <main className="relative z-10 max-w-6xl mx-auto px-6 lg:px-8 py-8">
        {clients.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
            <div className="glass-card rounded-3xl p-12 border border-border shadow-xl max-w-lg opacity-0 animate-fade-up">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center mx-auto mb-6">
                <Briefcase className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-2xl font-semibold mb-3">Willkommen im Workspace</h2>
              <p className="text-muted-foreground mb-8 leading-relaxed">
                Erstelle dein erstes Kundenprojekt, um mit der AI-gestuetzten Use-Case-Analyse zu beginnen.
              </p>
              <Button
                onClick={() => setShowCreateDialog(true)}
                size="lg"
                className="gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/30 hover:scale-[1.02] active:scale-[0.98] transition-all"
              >
                <Plus className="w-5 h-5" />
                Erstes Kundenprojekt anlegen
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Hero Section */}
            <div className="mb-8 opacity-0 animate-fade-up">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                    {getGreeting()}
                  </h1>
                  <p className="text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                      {activeClients} aktive {activeClients === 1 ? 'Projekt' : 'Projekte'}
                    </span>
                    {getLastActivity() && (
                      <>
                        <span className="text-border">·</span>
                        <span>Letzte Aktivitaet {getLastActivity()}</span>
                      </>
                    )}
                  </p>
                </div>
                <Button
                  onClick={() => setShowCreateDialog(true)}
                  className="gap-2 shadow-lg shadow-primary/20 hover:shadow-primary/30 hover:scale-[1.02] active:scale-[0.98] transition-all shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span className="hidden sm:inline">Neues Kundenprojekt</span>
                </Button>
              </div>
            </div>

            {/* Stats Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
              <div className="glass-card rounded-2xl p-5 border border-border opacity-0 animate-fade-up stagger-1 hover:border-primary/30 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-semibold tabular-nums">{clients.length}</p>
                    <p className="text-sm text-muted-foreground">Kundenprojekte gesamt</p>
                  </div>
                </div>
              </div>
              <div className="glass-card rounded-2xl p-5 border border-border opacity-0 animate-fade-up stagger-2 hover:border-accent/50 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-accent flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5 text-accent-foreground" />
                  </div>
                  <div>
                    <p className="text-2xl font-semibold tabular-nums">{activeClients}</p>
                    <p className="text-sm text-muted-foreground">Aktive Projekte</p>
                  </div>
                </div>
              </div>
              <div className="glass-card rounded-2xl p-5 border border-border opacity-0 animate-fade-up stagger-3 hover:border-green-500/40 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-xl bg-green-500/10 dark:bg-green-500/20 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-semibold tabular-nums">{completedMilestones}</p>
                    <p className="text-sm text-muted-foreground">Abgeschlossen</p>
                  </div>
                </div>
              </div>
            </div>

            {/* My Projects Section */}
            {meineKundenprojekte.length > 0 && (
              <>
                <div className="flex items-center gap-3 mb-4 opacity-0 animate-fade-up stagger-4">
                  <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                    Meine Kundenprojekte
                  </h2>
                  <div className="flex-1 h-px bg-border/50" />
                </div>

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
              </>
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
