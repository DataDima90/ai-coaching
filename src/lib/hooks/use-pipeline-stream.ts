'use client';

import { useState, useCallback } from 'react';
import { ActivityLogEntry, SSEEvent } from '@/types/agent';
import { CompletedStages } from '@/types/pipeline';
import { PipelineRecord } from '@/lib/db/pipelines';

export interface AgentNotification {
  id: string;
  observation: string;
  suggestion: string;
  severity: 'info' | 'warning' | 'suggestion';
  timestamp: string;
}

interface UsePipelineStreamReturn {
  activityLog: ActivityLogEntry[];
  isRunning: boolean;
  error: string | null;
  isDone: boolean;
  completedStages: CompletedStages;
  pipelineId: string | null;
  notifications: AgentNotification[];
  startPipeline: (transcript: string, completedStages?: CompletedStages) => Promise<void>;
  loadPipeline: (id: string) => Promise<void>;
  reset: () => void;
  dismissNotification: (id: string) => void;
}

/**
 * Custom hook for consuming SSE stream from /api/pipeline.
 * Manages activity log, checkpoints, pipeline ID, and final results.
 */
export function usePipelineStream(): UsePipelineStreamReturn {
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDone, setIsDone] = useState(false);
  const [completedStages, setCompletedStages] = useState<CompletedStages>({});
  const [pipelineId, setPipelineId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AgentNotification[]>([]);

  const startPipeline = useCallback(async (
    transcript: string,
    checkpointStages?: CompletedStages
  ) => {
    setIsRunning(true);
    setError(null);
    setActivityLog([]);
    setIsDone(false);
    setPipelineId(null);
    setNotifications([]);
    if (!checkpointStages) {
      setCompletedStages({});
    }

    try {
      const response = await fetch('/api/pipeline', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          transcript,
          completedStages: checkpointStages,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to start pipeline');
      }

      if (!response.body) {
        throw new Error('No response body');
      }

      // Parse SSE stream
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += value;
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;

          const data = line.slice(6);
          if (!data.trim()) continue;

          try {
            const event: SSEEvent = JSON.parse(data);

            // Handle different event types
            if ('type' in event && event.type === 'pipeline_created') {
              setPipelineId(event.pipelineId);
            } else if ('type' in event && event.type === 'notification') {
              setNotifications((prev) => [...prev, {
                id: crypto.randomUUID(),
                observation: event.observation,
                suggestion: event.suggestion,
                severity: event.severity,
                timestamp: new Date().toISOString(),
              }]);
            } else if ('id' in event && 'agent' in event && 'type' in event) {
              // ActivityLogEntry
              setActivityLog((prev) => [...prev, event]);
            } else if ('type' in event) {
              if (event.type === 'checkpoint') {
                setCompletedStages(event.completedStages);
              } else if (event.type === 'done') {
                setCompletedStages(event.data);
                setIsDone(true);
              } else if (event.type === 'error') {
                setError(event.message);
              }
            }
          } catch (parseError) {
            console.error('Failed to parse SSE event:', parseError, data);
          }
        }
      }
    } catch (err) {
      console.error('Pipeline stream error:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsRunning(false);
    }
  }, []);

  const loadPipeline = useCallback(async (id: string) => {
    try {
      const response = await fetch(`/api/pipelines/${id}`);
      if (!response.ok) {
        throw new Error('Failed to load pipeline');
      }

      const { pipeline, activityLog: log } = await response.json() as {
        pipeline: PipelineRecord;
        activityLog: ActivityLogEntry[];
      };

      setPipelineId(pipeline.id);
      setActivityLog(log);
      setError(pipeline.error ?? null);

      // Build CompletedStages from pipeline record
      const stages: CompletedStages = {};
      if (pipeline.extraction) stages.extraction = pipeline.extraction;
      if (pipeline.use_cases) stages.useCases = pipeline.use_cases;
      if (pipeline.evaluated_use_cases) stages.evaluatedUseCases = pipeline.evaluated_use_cases;
      if (pipeline.ranking) stages.ranking = pipeline.ranking;
      setCompletedStages(stages);

      // Mark as done if required stages (extraction + generation) are present
      setIsDone(!!(pipeline.extraction && pipeline.use_cases));
    } catch (err) {
      console.error('Load pipeline error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load pipeline');
    }
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const reset = useCallback(() => {
    setActivityLog([]);
    setIsRunning(false);
    setError(null);
    setIsDone(false);
    setCompletedStages({});
    setPipelineId(null);
    setNotifications([]);
  }, []);

  return {
    activityLog,
    isRunning,
    error,
    isDone,
    completedStages,
    pipelineId,
    notifications,
    startPipeline,
    loadPipeline,
    reset,
    dismissNotification,
  };
}
