'use client';

import { useState, useCallback } from 'react';
import { ActivityLogEntry, SSEEvent } from '@/types/agent';
import { PipelineResult, CompletedStages } from '@/types/pipeline';

interface UsePipelineStreamReturn {
  activityLog: ActivityLogEntry[];
  isRunning: boolean;
  error: string | null;
  result: PipelineResult | null;
  completedStages: CompletedStages;
  startPipeline: (transcript: string, completedStages?: CompletedStages) => Promise<void>;
  reset: () => void;
}

/**
 * Custom hook for consuming SSE stream from /api/pipeline.
 * Manages activity log, checkpoints, and final results.
 */
export function usePipelineStream(): UsePipelineStreamReturn {
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [completedStages, setCompletedStages] = useState<CompletedStages>({});

  const startPipeline = useCallback(async (
    transcript: string,
    checkpointStages?: CompletedStages
  ) => {
    setIsRunning(true);
    setError(null);
    setActivityLog([]);
    setResult(null);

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
            if ('id' in event && 'agent' in event && 'type' in event) {
              // ActivityLogEntry
              setActivityLog((prev) => [...prev, event]);
            } else if ('type' in event) {
              if (event.type === 'checkpoint') {
                setCompletedStages(event.completedStages);
              } else if (event.type === 'done') {
                setResult(event.data);
                setIsRunning(false);
              } else if (event.type === 'error') {
                setError(event.message);
                setIsRunning(false);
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
      setIsRunning(false);
    }
  }, []);

  const reset = useCallback(() => {
    setActivityLog([]);
    setIsRunning(false);
    setError(null);
    setResult(null);
    setCompletedStages({});
  }, []);

  return {
    activityLog,
    isRunning,
    error,
    result,
    completedStages,
    startPipeline,
    reset,
  };
}
