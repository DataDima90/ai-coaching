'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PipelineSummary } from '@/lib/db/pipelines';

interface PipelineHistoryProps {
  onSelect: (id: string) => void;
  currentPipelineId: string | null;
}

const statusConfig: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  running: { label: 'Running', variant: 'default' },
  completed: { label: 'Completed', variant: 'secondary' },
  failed: { label: 'Failed', variant: 'destructive' },
};

export function PipelineHistory({ onSelect, currentPipelineId }: PipelineHistoryProps) {
  const [pipelines, setPipelines] = useState<PipelineSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchPipelines = async () => {
    try {
      const response = await fetch('/api/pipelines');
      if (response.ok) {
        const data = await response.json();
        setPipelines(data.pipelines);
      }
    } catch (err) {
      console.error('Failed to fetch pipelines:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPipelines();
  }, [currentPipelineId]); // Re-fetch when a new pipeline completes

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Delete this pipeline run?')) return;

    try {
      const response = await fetch(`/api/pipelines/${id}`, { method: 'DELETE' });
      if (response.ok) {
        setPipelines((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (err) {
      console.error('Failed to delete pipeline:', err);
    }
  };

  if (isLoading) {
    return (
      <div className="text-sm text-muted-foreground py-2">Loading history...</div>
    );
  }

  if (pipelines.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-muted-foreground">Recent Analyses</h3>
      <div className="space-y-2 max-h-[300px] overflow-y-auto">
        {pipelines.map((pipeline) => {
          const config = statusConfig[pipeline.status] ?? statusConfig.failed;
          const isActive = pipeline.id === currentPipelineId;

          return (
            <Card
              key={pipeline.id}
              className={`cursor-pointer transition-colors hover:bg-muted/50 ${isActive ? 'ring-2 ring-primary' : ''}`}
              onClick={() => onSelect(pipeline.id)}
            >
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant={config.variant} className="text-xs">
                        {config.label}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {pipeline.stagesCompleted}/4 stages
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">
                      {pipeline.transcriptPreview}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date(pipeline.createdAt).toLocaleDateString('de-DE', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                    onClick={(e) => handleDelete(pipeline.id, e)}
                  >
                    x
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
