'use client';

import { useRouter } from 'next/navigation';
import { ClientWithBerater, MILESTONE_LABELS, MILESTONE_STEPS } from '@/types/client';
import { Badge } from '@/components/ui/badge';
import { Building2, ArrowRight, Lock, User, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ClientCardProps {
  client: ClientWithBerater;
  onNavigate?: (id: string) => void;
  isFeatured?: boolean;
  isReadOnly?: boolean;
}

// Attention level based on time since last update
type AttentionLevel = 'active' | 'idle' | 'needs-attention';

function getAttentionLevel(updatedAt: string): AttentionLevel {
  const diffMs = Date.now() - new Date(updatedAt).getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  if (diffDays < 2) return 'active';
  if (diffDays < 5) return 'idle';
  return 'needs-attention';
}

function getAttentionLabel(level: AttentionLevel): string {
  switch (level) {
    case 'active': return 'Kuerzlich aktiv';
    case 'idle': return 'Wartet';
    case 'needs-attention': return 'Braucht Aufmerksamkeit';
  }
}

function getRelativeTime(updatedAt: string): string {
  const diffMs = Date.now() - new Date(updatedAt).getTime();
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const days = Math.floor(hours / 24);
  if (hours < 1) return 'gerade eben';
  if (hours < 24) return `vor ${hours}h`;
  if (days === 1) return 'gestern';
  return `vor ${days} Tagen`;
}

export function ClientCard({ client, onNavigate, isFeatured = false, isReadOnly = false }: ClientCardProps) {
  const router = useRouter();

  const handleClick = () => {
    if (onNavigate) {
      onNavigate(client.id);
    } else {
      router.push(`/clients/${client.id}`);
    }
  };

  const isComplete = client.current_milestone === 'umsetzung';
  const attention = getAttentionLevel(client.updated_at);

  return (
    <div
      onClick={handleClick}
      className={cn(
        'group relative rounded-xl p-4 cursor-pointer transition-all duration-300',
        // Base styles
        'glass-card border',
        // Read-only state
        isReadOnly && 'opacity-75',
        // Featured state - subtle highlight
        isFeatured && client.is_active && !isReadOnly && [
          'ring-2 ring-primary/20 border-primary/30',
          'shadow-lg shadow-primary/5',
        ],
        // Needs-attention left accent
        !isReadOnly && attention === 'needs-attention' && client.is_active && !isFeatured && [
          'ring-1 ring-amber-500/20 border-amber-500/30',
        ],
        // Active vs inactive
        client.is_active && !isReadOnly
          ? 'border-border hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10 hover:-translate-y-1'
          : 'border-border/50 hover:opacity-90',
        // Hover glow effect
        'before:absolute before:inset-0 before:rounded-xl before:opacity-0 before:transition-opacity before:duration-300',
        'hover:before:opacity-100',
        client.is_active && !isReadOnly && 'before:bg-gradient-to-br before:from-primary/5 before:to-transparent'
      )}
    >
      {/* Featured badge */}
      {isFeatured && client.is_active && !isReadOnly && (
        <div className="absolute -top-2 left-4 px-2 py-0.5 bg-primary text-primary-foreground text-[10px] font-medium uppercase tracking-wider rounded-full shadow-sm">
          Zuletzt bearbeitet
        </div>
      )}

      {/* Needs-attention badge (only when NOT featured) */}
      {!isFeatured && !isReadOnly && attention === 'needs-attention' && client.is_active && (
        <div className="absolute -top-2 left-4 px-2 py-0.5 bg-amber-500/90 text-white text-[10px] font-medium uppercase tracking-wider rounded-full shadow-sm">
          Aktion nötig
        </div>
      )}

      {/* Read-only indicator */}
      {isReadOnly && (
        <div className="absolute -top-2 left-4 px-2 py-0.5 bg-muted text-muted-foreground text-[10px] font-medium uppercase tracking-wider rounded-full shadow-sm flex items-center gap-1">
          <Lock size={9} />
          Nur Lesen
        </div>
      )}

      {/* Status indicator dot */}
      {client.is_active && !isReadOnly && (
        <div className="absolute top-3.5 right-3.5">
          <div
            className={cn(
              'w-2 h-2 rounded-full transition-all duration-300',
              isComplete && 'bg-green-500 shadow-sm shadow-green-500/50',
              !isComplete && attention === 'active' && 'bg-primary pulse-glow',
              !isComplete && attention === 'idle' && 'bg-muted-foreground/40',
              !isComplete && attention === 'needs-attention' && 'bg-amber-500 shadow-sm shadow-amber-500/50'
            )}
            title={getAttentionLabel(attention)}
          />
        </div>
      )}

      {/* Client Info */}
      <div className={cn('flex items-start gap-3 mb-3 relative z-10', (isFeatured || (!isFeatured && attention === 'needs-attention' && client.is_active && !isReadOnly)) && 'mt-1.5')}>
        <div className={cn(
          'w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-all duration-300',
          'bg-gradient-to-br from-primary/20 to-primary/5',
          'group-hover:from-primary/30 group-hover:to-primary/15 group-hover:scale-105',
          isFeatured && 'from-primary/25 to-primary/10'
        )}>
          <Building2 className={cn(
            'w-5 h-5 text-primary transition-transform duration-300',
            'group-hover:scale-110'
          )} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className={cn(
            'font-semibold text-sm truncate transition-colors duration-200',
            !isReadOnly && 'group-hover:text-primary',
            isFeatured && 'text-foreground'
          )}>
            {client.name}
          </h3>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {client.industry && (
              <Badge
                variant="secondary"
                className="text-xs font-medium bg-secondary/80 group-hover:bg-secondary transition-colors"
              >
                {client.industry}
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Pipeline Progress Bar */}
      <div className="relative z-10 mb-3">
        <div className="flex items-center justify-between mb-1.5">
          <span className={cn(
            'text-[10px] font-medium uppercase tracking-wider',
            isComplete ? 'text-green-600 dark:text-green-400' : 'text-primary'
          )}>
            {MILESTONE_LABELS[client.current_milestone]}
          </span>
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
            <Clock size={9} />
            <span>{getRelativeTime(client.updated_at)}</span>
          </div>
        </div>
        {/* Step indicators */}
        <div className="flex gap-1">
          {MILESTONE_STEPS.map((step, i) => {
            const currentIndex = MILESTONE_STEPS.indexOf(client.current_milestone);
            const isDone = i < currentIndex;
            const isCurrent = i === currentIndex;
            return (
              <div
                key={step}
                className={cn(
                  'h-1 rounded-full flex-1 transition-all duration-500',
                  isDone && 'bg-primary',
                  isCurrent && 'bg-primary/60',
                  !isDone && !isCurrent && 'bg-border',
                  isComplete && 'bg-green-500'
                )}
                title={MILESTONE_LABELS[step]}
              />
            );
          })}
        </div>
      </div>

      {/* Contact + Berater */}
      <div className="pt-2.5 border-t border-border/50 relative z-10 group-hover:border-border/70 transition-colors space-y-1">
        {client.contact_name && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <User className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{client.contact_name}</span>
            {client.contact_role && (
              <span className="text-xs text-muted-foreground/60 truncate">· {client.contact_role}</span>
            )}
          </div>
        )}
        {client.berater_name && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground/70">
            <span className="w-3.5 shrink-0 text-center text-[10px]">B</span>
            <span className="truncate">{client.berater_name}</span>
          </div>
        )}
        {!client.contact_name && !client.berater_name && (
          <p className="text-xs text-muted-foreground/40">Kein Ansprechpartner hinterlegt</p>
        )}
      </div>

      {/* Hover Arrow with enhanced animation */}
      <div className={cn(
        'absolute bottom-4 right-4 transition-all duration-300',
        'opacity-0 translate-x-0 group-hover:opacity-100 group-hover:translate-x-1'
      )}>
        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
          <ArrowRight className="w-3.5 h-3.5 text-primary" />
        </div>
      </div>
    </div>
  );
}
