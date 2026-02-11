'use client';

import { Check, Circle } from 'lucide-react';
import { MilestoneStep, MILESTONE_STEPS, MILESTONE_LABELS, MilestoneStatus } from '@/types/client';
import { cn } from '@/lib/utils';

interface MilestoneProgressProps {
  currentMilestone: MilestoneStep;
}

export function MilestoneProgress({ currentMilestone }: MilestoneProgressProps) {
  const currentIndex = MILESTONE_STEPS.indexOf(currentMilestone);

  const getStepStatus = (index: number): MilestoneStatus => {
    if (index < currentIndex) return 'done';
    if (index === currentIndex) return 'current';
    return 'future';
  };

  return (
    <div className="flex items-center justify-between w-full">
      {MILESTONE_STEPS.map((step, index) => {
        const status = getStepStatus(index);
        const isLast = index === MILESTONE_STEPS.length - 1;

        return (
          <div key={step} className="flex items-center flex-1">
            <div className="flex flex-col items-center">
              {/* Circle/Icon */}
              <div
                className={cn(
                  'flex items-center justify-center rounded-full transition-all',
                  status === 'done' && 'text-primary',
                  status === 'current' && 'text-primary scale-110',
                  status === 'future' && 'text-muted-foreground'
                )}
              >
                {status === 'done' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Circle className={cn('w-4 h-4', status === 'current' && 'fill-current')} />
                )}
              </div>

              {/* Label */}
              <span
                className={cn(
                  'text-xs mt-1 whitespace-nowrap',
                  status === 'done' && 'text-primary',
                  status === 'current' && 'text-primary font-medium',
                  status === 'future' && 'text-muted-foreground'
                )}
              >
                {MILESTONE_LABELS[step]}
              </span>
            </div>

            {/* Connecting Line */}
            {!isLast && (
              <div
                className={cn(
                  'flex-1 h-[1px] mx-1 transition-colors',
                  index < currentIndex ? 'bg-primary' : 'bg-border'
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
