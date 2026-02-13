'use client';

import { useRouter } from 'next/navigation';
import { ClientWithBerater } from '@/types/client';
import { Badge } from '@/components/ui/badge';
import { MilestoneProgress } from '@/components/milestone-progress';
import { Building2, ArrowRight, Lock, User } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ClientCardProps {
  client: ClientWithBerater;
  onNavigate?: (id: string) => void;
  isFeatured?: boolean;
  isReadOnly?: boolean;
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

  return (
    <div
      onClick={handleClick}
      className={cn(
        'group relative rounded-2xl p-5 cursor-pointer transition-all duration-300',
        // Base styles
        'glass-card border',
        // Read-only state
        isReadOnly && 'opacity-75',
        // Featured state - subtle highlight
        isFeatured && client.is_active && !isReadOnly && [
          'ring-2 ring-primary/20 border-primary/30',
          'shadow-lg shadow-primary/5',
        ],
        // Active vs inactive
        client.is_active && !isReadOnly
          ? 'border-border hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10 hover:-translate-y-1'
          : 'border-border/50 hover:opacity-90',
        // Hover glow effect
        'before:absolute before:inset-0 before:rounded-2xl before:opacity-0 before:transition-opacity before:duration-300',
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

      {/* Read-only indicator */}
      {isReadOnly && (
        <div className="absolute -top-2 left-4 px-2 py-0.5 bg-muted text-muted-foreground text-[10px] font-medium uppercase tracking-wider rounded-full shadow-sm flex items-center gap-1">
          <Lock size={9} />
          Nur Lesen
        </div>
      )}

      {/* Status indicator */}
      {client.is_active && !isReadOnly && (
        <div className="absolute top-4 right-4">
          <div className={cn(
            'w-2.5 h-2.5 rounded-full transition-all duration-300',
            isComplete
              ? 'bg-green-500 shadow-sm shadow-green-500/50'
              : 'bg-primary pulse-glow'
          )} />
        </div>
      )}

      {/* Client Info */}
      <div className={cn('flex items-start gap-4 mb-5 relative z-10', isFeatured && 'mt-2')}>
        <div className={cn(
          'w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300',
          'bg-gradient-to-br from-primary/20 to-primary/5',
          'group-hover:from-primary/30 group-hover:to-primary/15 group-hover:scale-105',
          isFeatured && 'from-primary/25 to-primary/10'
        )}>
          <Building2 className={cn(
            'w-6 h-6 text-primary transition-transform duration-300',
            'group-hover:scale-110'
          )} />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className={cn(
            'font-semibold text-base truncate transition-colors duration-200',
            !isReadOnly && 'group-hover:text-primary',
            isFeatured && 'text-foreground'
          )}>
            {client.name}
          </h3>
          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <Badge
              variant="secondary"
              className="text-xs font-medium bg-secondary/80 group-hover:bg-secondary transition-colors"
            >
              {client.industry}
            </Badge>
            {client.berater_name && (
              <Badge
                variant="outline"
                className="text-xs font-normal text-muted-foreground border-border/60 flex items-center gap-1"
              >
                <User size={10} />
                {client.berater_name}
              </Badge>
            )}
          </div>
        </div>
      </div>

      {/* Progress */}
      <div className="pt-4 border-t border-border/50 relative z-10 group-hover:border-border/70 transition-colors">
        <MilestoneProgress currentMilestone={client.current_milestone} />
      </div>

      {/* Hover Arrow with enhanced animation */}
      <div className={cn(
        'absolute bottom-5 right-5 transition-all duration-300',
        'opacity-0 translate-x-0 group-hover:opacity-100 group-hover:translate-x-1'
      )}>
        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
          <ArrowRight className="w-4 h-4 text-primary" />
        </div>
      </div>
    </div>
  );
}
