'use client';

import { useState, useCallback } from 'react';
import { CompletedStages } from '@/types/pipeline';
import { ActivityLogEntry } from '@/types/agent';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { UseCaseCard } from '@/components/use-case-card';
import { InsightDisplay } from '@/components/insight-display';
import { ActivityLog } from '@/components/activity-log';
import { RefinementChat } from '@/components/refinement-chat';

interface PipelineResultsProps {
  data: CompletedStages;
  activityLog?: ActivityLogEntry[];
  pipelineId?: string | null;
}

type RefinementStage = 'extraction' | 'generation';

export function PipelineResults({ data, activityLog, pipelineId }: PipelineResultsProps) {
  const [activeRefinement, setActiveRefinement] = useState<RefinementStage | null>(null);

  const handleStageUpdated = useCallback(() => {
    // Downstream stages have been re-run.
    // A full reload would require refetching from the API,
    // but for now the user can reload or use history to see updated results.
  }, []);

  const RefineButton = ({ stage }: { stage: RefinementStage }) => {
    if (!pipelineId) return null;
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => setActiveRefinement(activeRefinement === stage ? null : stage)}
        className="text-xs"
      >
        {activeRefinement === stage ? 'Close Chat' : 'Refine with Agent'}
      </Button>
    );
  };

  return (
    <div className="mt-8 space-y-4">
      {/* Active refinement chat */}
      {activeRefinement && pipelineId && (
        <RefinementChat
          pipelineId={pipelineId}
          stage={activeRefinement}
          onClose={() => setActiveRefinement(null)}
          onStageUpdated={handleStageUpdated}
        />
      )}

      <Tabs defaultValue="usecases">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="usecases">Use Cases</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
          <TabsTrigger value="activity">Agent Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="usecases" className="mt-6">
          {data.useCases && data.useCases.length > 0 ? (
            <>
              <div className="flex items-center gap-2 mb-4">
                <h2 className="text-2xl font-bold">Generated Use Cases</h2>
                <span className="text-sm text-muted-foreground">({data.useCases.length})</span>
                <div className="flex-1" />
                <RefineButton stage="generation" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.useCases.map((uc) => (
                  <UseCaseCard key={uc.id} useCase={uc} />
                ))}
              </div>
            </>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-center text-muted-foreground">
                  Use cases not yet generated.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="insights" className="mt-6">
          {data.extraction ? (
            <>
              <div className="flex items-center justify-between mb-4">
                <div />
                <RefineButton stage="extraction" />
              </div>
              <InsightDisplay data={data.extraction} />
            </>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-center text-muted-foreground">
                  Extraction not yet completed.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          {activityLog && activityLog.length > 0 ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl font-bold mb-2">Agent Activity Log</h2>
                <p className="text-sm text-muted-foreground">
                  Complete decision trace from the coordinator and specialist agents.
                  Coordinator reasoning shows how agents decided which steps to take.
                </p>
              </div>
              <ActivityLog entries={activityLog} isRunning={false} />
            </div>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <p className="text-center text-muted-foreground">
                  No agent activity log available. This feature is enabled when using the
                  coordinator-based pipeline.
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
