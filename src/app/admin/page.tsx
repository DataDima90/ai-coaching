'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Plus,
  User,
  Shield,
  Loader2,
  Trash2,
  UserX,
  UserCheck,
  MoreVertical
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { InviteDialog } from '@/components/admin/invite-dialog';
import { DeleteBeraterDialog } from '@/components/admin/delete-berater-dialog';
import { Berater } from '@/types/berater';
import { cn } from '@/lib/utils';

export default function AdminPage() {
  const [beraters, setBeraters] = useState<Berater[]>([]);
  const [currentBerater, setCurrentBerater] = useState<{ id: string; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [beraterToDelete, setBeraterToDelete] = useState<Berater | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const verifyAccess = async () => {
      try {
        const response = await fetch('/api/berater/me');
        if (!response.ok) {
          router.push('/login');
          return;
        }
        const berater = await response.json();
        setCurrentBerater(berater);

        if (berater.role !== 'admin') {
          router.push('/dashboard');
        }
      } catch {
        router.push('/login');
      }
    };
    verifyAccess();
    fetchBeraters();
  }, [router]);

  const fetchBeraters = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/beraters');
      if (!response.ok) {
        throw new Error('Team konnte nicht geladen werden');
      }
      const data = await response.json();
      setBeraters(data.beraters ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden');
    } finally {
      setLoading(false);
    }
  };

  const handleInviteSuccess = () => {
    setShowInviteDialog(false);
    fetchBeraters();
  };

  const handleDeleteSuccess = () => {
    setBeraterToDelete(null);
    fetchBeraters();
  };

  const handleToggleActive = async (berater: Berater) => {
    setTogglingId(berater.id);
    try {
      const response = await fetch(`/api/admin/beraters/${berater.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: !berater.is_active }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Aktion fehlgeschlagen');
      }

      fetchBeraters();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aktion fehlgeschlagen');
    } finally {
      setTogglingId(null);
    }
  };

  // Show nothing while checking access
  if (!currentBerater || currentBerater.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const activeCount = beraters.filter(b => b.is_active).length;
  const inactiveCount = beraters.filter(b => !b.is_active).length;

  return (
    <AppShell>
      <div className="h-full overflow-y-auto elegant-scrollbar">
        <div className="max-w-4xl mx-auto px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-2xl font-semibold">Team verwalten</h1>
              <p className="text-muted-foreground mt-1">
                {activeCount} aktiv{inactiveCount > 0 && `, ${inactiveCount} deaktiviert`}
              </p>
            </div>
            <Button onClick={() => setShowInviteDialog(true)} className="gap-2">
              <Plus size={16} />
              Einladen
            </Button>
          </div>

          {/* Error State */}
          {error && (
            <div className="glass-card rounded-xl p-4 border border-destructive/30 bg-destructive/5 mb-6 flex items-center justify-between">
              <p className="text-destructive text-sm">{error}</p>
              <Button variant="ghost" size="sm" onClick={() => setError(null)}>
                Schließen
              </Button>
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Team List */}
          {!loading && (
            <div className="glass-card rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-3 bg-muted/30 border-b border-border">
                <h2 className="text-sm font-medium">Team-Mitglieder</h2>
              </div>
              <div className="divide-y divide-border">
                {beraters.length === 0 ? (
                  <div className="px-4 py-8 text-center text-muted-foreground">
                    Noch keine Team-Mitglieder vorhanden
                  </div>
                ) : (
                  beraters.map((berater) => {
                    const isSelf = berater.id === currentBerater?.id;
                    const isToggling = togglingId === berater.id;

                    return (
                      <div
                        key={berater.id}
                        className={cn(
                          'px-4 py-3 flex items-center gap-4',
                          !berater.is_active && 'bg-muted/20'
                        )}
                      >
                        {/* Avatar */}
                        <div className={cn(
                          'w-10 h-10 rounded-full flex items-center justify-center shrink-0',
                          berater.is_active ? 'bg-primary/10' : 'bg-muted'
                        )}>
                          <User size={18} className={berater.is_active ? 'text-primary' : 'text-muted-foreground'} />
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            'font-medium truncate',
                            !berater.is_active && 'text-muted-foreground'
                          )}>
                            {berater.name}
                            {isSelf && (
                              <span className="text-xs text-muted-foreground ml-2">(Du)</span>
                            )}
                          </p>
                          <p className="text-sm text-muted-foreground truncate">{berater.email}</p>
                        </div>

                        {/* Status Badges */}
                        <div className="flex items-center gap-2 shrink-0">
                          {!berater.is_active && (
                            <Badge variant="outline" className="text-muted-foreground border-muted-foreground/30">
                              Deaktiviert
                            </Badge>
                          )}
                          {berater.role === 'admin' && (
                            <Badge variant="default" className="gap-1">
                              <Shield size={12} />
                              Admin
                            </Badge>
                          )}
                        </div>

                        {/* Actions */}
                        {!isSelf && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                disabled={isToggling}
                              >
                                {isToggling ? (
                                  <Loader2 size={16} className="animate-spin" />
                                ) : (
                                  <MoreVertical size={16} />
                                )}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleToggleActive(berater)}>
                                {berater.is_active ? (
                                  <>
                                    <UserX size={14} className="mr-2" />
                                    Zugang deaktivieren
                                  </>
                                ) : (
                                  <>
                                    <UserCheck size={14} className="mr-2" />
                                    Zugang aktivieren
                                  </>
                                )}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => setBeraterToDelete(berater)}
                                className="text-destructive focus:text-destructive"
                              >
                                <Trash2 size={14} className="mr-2" />
                                Endgültig löschen
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Help Text */}
          <p className="text-xs text-muted-foreground mt-4 text-center">
            Alle Team-Mitglieder können Kundenprojekte bearbeiten. Admins können zusätzlich das Team verwalten.
          </p>
        </div>
      </div>

      {/* Invite Dialog */}
      <InviteDialog
        open={showInviteDialog}
        onOpenChange={setShowInviteDialog}
        onSuccess={handleInviteSuccess}
      />

      {/* Delete Confirmation Dialog */}
      <DeleteBeraterDialog
        berater={beraterToDelete}
        onOpenChange={(open) => !open && setBeraterToDelete(null)}
        onSuccess={handleDeleteSuccess}
      />
    </AppShell>
  );
}
