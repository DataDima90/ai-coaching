'use client';

import { ExtractionResult } from '@/types/insights';
import { RankedUseCase } from '@/types/pipeline';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { UseCaseCard } from '@/components/use-case-card';
import { InsightDisplay } from '@/components/insight-display';

interface ResultsPanelProps {
  extraction: ExtractionResult | null;
  rankedUseCases: RankedUseCase[] | null;
}

export function ResultsPanel({ extraction, rankedUseCases }: ResultsPanelProps) {
  const useCaseCount = rankedUseCases?.length ?? 0;
  const insightCount = extraction
    ? extraction.painPoints.length + extraction.processes.length + extraction.opportunities.length
    : 0;

  return (
    <div className="flex flex-col h-full">
      <Tabs defaultValue="use-cases" className="flex flex-col flex-1">
        <TabsList className="grid grid-cols-2 w-full">
          <TabsTrigger value="use-cases">
            Use Cases {useCaseCount > 0 && `(${useCaseCount})`}
          </TabsTrigger>
          <TabsTrigger value="insights">
            Insights {insightCount > 0 && `(${insightCount})`}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="use-cases" className="flex-1 mt-4">
          <ScrollArea className="h-full">
            <div className="px-4 pb-4">
              {rankedUseCases && rankedUseCases.length > 0 ? (
                <div className="space-y-4">
                  {rankedUseCases.map((rankedUseCase) => (
                    <UseCaseCard
                      key={rankedUseCase.useCase.id}
                      useCase={rankedUseCase.useCase}
                      rank={rankedUseCase.rank}
                      isTopFive={rankedUseCase.isTopFive}
                      compositeScore={rankedUseCase.compositeScore}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center h-64 text-center px-4">
                  <p className="text-muted-foreground">
                    No use cases generated yet. Share an interview transcript in the chat to start analysis.
                  </p>
                </div>
              )}
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="insights" className="flex-1 mt-4">
          <ScrollArea className="h-full">
            <div className="px-4 pb-4">
              {extraction ? (
                <InsightDisplay data={extraction} />
              ) : (
                <div className="flex items-center justify-center h-64 text-center px-4">
                  <p className="text-muted-foreground">
                    No insights extracted yet. Share an interview transcript in the chat to start analysis.
                  </p>
                </div>
              )}
            </div>
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
}
