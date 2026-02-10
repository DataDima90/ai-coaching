import { PipelineResult } from '@/types/pipeline';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RankingDisplay } from '@/components/ranking-display';
import { UseCaseCard } from '@/components/use-case-card';
import { EvaluationDisplay } from '@/components/evaluation-display';
import { InsightDisplay } from '@/components/insight-display';

interface PipelineResultsProps {
  data: PipelineResult;
}

export function PipelineResults({ data }: PipelineResultsProps) {
  return (
    <div className="mt-8">
      <Tabs defaultValue="ranking">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="ranking">Ranking</TabsTrigger>
          <TabsTrigger value="usecases">Use Cases</TabsTrigger>
          <TabsTrigger value="evaluations">Evaluations</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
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
      </Tabs>
    </div>
  );
}
