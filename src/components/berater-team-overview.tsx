'use client';

import { useState, useEffect } from 'react';
import { User, Shield, Mail, FolderOpen, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface BeraterTeamMember {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'berater';
  is_active: boolean;
  created_at: string;
  clientCount: number;
}

export function BeraterTeamOverview() {
  const [team, setTeam] = useState<BeraterTeamMember[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadTeam = async () => {
      try {
        const response = await fetch('/api/berater/team');
        if (response.ok) {
          const data = await response.json();
          setTeam(data.team ?? []);
          setCurrentUserId(data.currentUserId ?? null);
        }
      } catch {
        // Non-critical
      } finally {
        setLoading(false);
      }
    };
    loadTeam();
  }, []);

  const activeMembers = team.filter((m) => m.is_active);
  const inactiveMembers = team.filter((m) => !m.is_active);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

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
      <main className="relative z-10 max-w-4xl mx-auto px-6 lg:px-8 py-8">
        {/* Hero Section */}
        <div className="mb-8 opacity-0 animate-fade-up">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
            Berater-Team
          </h1>
          <p className="text-muted-foreground mt-1">
            {activeMembers.length} aktive{' '}
            {activeMembers.length === 1 ? 'Berater' : 'Berater'} in deinem Team
          </p>
        </div>

        {/* Active Members */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          {activeMembers.map((member, index) => {
            const isMe = member.id === currentUserId;

            return (
              <div
                key={member.id}
                className={cn(
                  'glass-card rounded-2xl p-5 border border-border transition-all duration-300',
                  'opacity-0 animate-fade-up',
                  isMe && 'ring-2 ring-primary/20 border-primary/30',
                  index === 0 && 'stagger-1',
                  index === 1 && 'stagger-2',
                  index >= 2 && 'stagger-3',
                )}
                style={index >= 2 ? { animationDelay: `${0.1 + index * 0.05}s` } : undefined}
              >
                <div className="flex items-start gap-4">
                  {/* Avatar */}
                  <div className={cn(
                    'w-12 h-12 rounded-xl flex items-center justify-center shrink-0',
                    isMe
                      ? 'bg-gradient-to-br from-primary/20 to-primary/5'
                      : 'bg-gradient-to-br from-muted to-muted/50'
                  )}>
                    <User className={cn(
                      'w-6 h-6',
                      isMe ? 'text-primary' : 'text-muted-foreground'
                    )} />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-base truncate">{member.name}</h3>
                      {isMe && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-primary/30 text-primary bg-primary/5">
                          Du
                        </Badge>
                      )}
                      {member.role === 'admin' && (
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-amber-500/30 text-amber-600 dark:text-amber-400 bg-amber-500/5">
                          <Shield size={9} className="mr-0.5" />
                          Admin
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-sm text-muted-foreground mb-2">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{member.email}</span>
                    </div>

                    {/* Stats */}
                    <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2 border-t border-border/50">
                      <div className="flex items-center gap-1">
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>{member.clientCount} {member.clientCount === 1 ? 'Projekt' : 'Projekte'}</span>
                      </div>
                      <span className="text-border">·</span>
                      <span>Seit {formatDate(member.created_at)}</span>
                    </div>
                  </div>

                  {/* Active indicator */}
                  <div className="w-2.5 h-2.5 rounded-full bg-primary pulse-glow shrink-0 mt-1" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Inactive Members */}
        {inactiveMembers.length > 0 && (
          <>
            <div className="flex items-center gap-3 mb-4 opacity-0 animate-fade-up stagger-4">
              <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                Inaktive Berater
              </h2>
              <div className="flex-1 h-px bg-border/50" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {inactiveMembers.map((member) => (
                <div
                  key={member.id}
                  className="glass-card rounded-2xl p-5 border border-border/50 opacity-60"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-muted/50 flex items-center justify-center shrink-0">
                      <User className="w-5 h-5 text-muted-foreground/50" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-sm truncate">{member.name}</h3>
                      <p className="text-xs text-muted-foreground truncate">{member.email}</p>
                    </div>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                      Inaktiv
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Empty state */}
        {team.length === 0 && (
          <div className="glass-card rounded-2xl border border-dashed border-border p-8 text-center opacity-0 animate-fade-up stagger-1">
            <p className="text-muted-foreground">
              Noch keine Berater im Team. Lade Kollegen ueber den Admin-Bereich ein.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
