import { PipelineResult } from '@/types/pipeline';
import { ActivityLogEntry } from '@/types/agent';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RankingDisplay } from '@/components/ranking-display';
import { UseCaseCard } from '@/components/use-case-card';
import { EvaluationDisplay } from '@/components/evaluation-display';
import { InsightDisplay } from '@/components/insight-display';
import { ActivityLog } from '@/components/activity-log';

interface PipelineResultsProps {
  data: PipelineResult;
  activityLog?: ActivityLogEntry[];
}

export function PipelineResults({ data, activityLog }: PipelineResultsProps) {
  return (
    <div className="mt-8">
      <Tabs defaultValue="ranking">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="ranking">Ranking</TabsTrigger>
          <TabsTrigger value="usecases">Use Cases</TabsTrigger>
          <TabsTrigger value="evaluations">Evaluations</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
          <TabsTrigger value="activity">Agent Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="ranking" className="mt-6">
          <RankingDisplay ranking={data.ranking} />
        </TabsContent>

        <TabsContent value="usecases" className="mt-6">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-2xl font-bold">Generated Use Cases</h2>
            <span className="text-sm text-muted-foreground">({data.useCases.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.useCases.map((uc) => (
              <UseCaseCard key={uc.id} useCase={uc} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="evaluations" className="mt-6">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-2xl font-bold">Use Case Evaluations</h2>
          </div>
          <div className="space-y-6">
            {data.evaluatedUseCases.map((euc) => (
              <Card key={euc.useCase.id}>
                <CardHeader>
                  <CardTitle className="text-lg">{euc.useCase.title}</CardTitle>
                  <p className="text-sm text-gray-500">{euc.useCase.description}</p>
                </CardHeader>
                <CardContent>
                  <EvaluationDisplay evaluation={euc.evaluation} />
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="insights" className="mt-6">
          <InsightDisplay data={data.extraction} />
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
