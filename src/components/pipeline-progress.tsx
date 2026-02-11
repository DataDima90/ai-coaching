'use client';

import { ActivityLogEntry } from '@/types/agent';
import { ActivityLog } from '@/components/activity-log';

interface PipelineProgressProps {
  entries: ActivityLogEntry[];
  isRunning: boolean;
}

export function PipelineProgress({ entries, isRunning }: PipelineProgressProps) {
  if (entries.length === 0 && !isRunning) return null;

  return <ActivityLog entries={entries} isRunning={isRunning} />;
}
