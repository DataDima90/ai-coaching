'use client';

import { ExtractionResult } from '@/types/insights';
import { RankedUseCase } from '@/types/pipeline';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UseCaseCard } from '@/components/use-case-card';
import { InsightDisplay } from '@/components/insight-display';
import { Check, Circle } from 'lucide-react';

interface ResultsPanelProps {
  extraction: ExtractionResult | null;
  rankedUseCases: RankedUseCase[] | null;
  pipelineProgress: {
    extraction: boolean;
    generation: boolean;
    evaluation: boolean;
    ranking: boolean;
  };
}

export function ResultsPanel({ extraction, rankedUseCases, pipelineProgress }: ResultsPanelProps) {
  const useCaseCount = rankedUseCases?.length ?? 0;
  const insightCount = extraction
    ? extraction.painPoints.length + extraction.processes.length + extraction.opportunities.length
    : 0;

  return (
    <div className="flex flex-col h-full">
      {/* Pipeline Progress Indicator */}
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className={pipelineProgress.extraction ? 'text-green-400 flex items-center gap-1' : 'flex items-center gap-1'}>
            {pipelineProgress.extraction ? <Check size={14} /> : <Circle size={14} />}
            Extract
          </span>
          <span className="text-border">-</span>
          <span className={pipelineProgress.generation ? 'text-green-400 flex items-center gap-1' : 'flex items-center gap-1'}>
            {pipelineProgress.generation ? <Check size={14} /> : <Circle size={14} />}
            Generate
          </span>
          <span className="text-border">-</span>
          <span className={pipelineProgress.evaluation ? 'text-green-400 flex items-center gap-1' : 'flex items-center gap-1'}>
            {pipelineProgress.evaluation ? <Check size={14} /> : <Circle size={14} />}
            Evaluate
          </span>
          <span className="text-border">-</span>
          <span className={pipelineProgress.ranking ? 'text-green-400 flex items-center gap-1' : 'flex items-center gap-1'}>
            {pipelineProgress.ranking ? <Check size={14} /> : <Circle size={14} />}
            Rank
          </span>
        </div>
      </div>

      <Tabs defaultValue="use-cases" className="flex flex-col flex-1 min-h-0">
        <TabsList className="grid grid-cols-2 w-full shrink-0">
          <TabsTrigger value="use-cases">
            Use Cases {useCaseCount > 0 && `(${useCaseCount})`}
          </TabsTrigger>
          <TabsTrigger value="insights">
            Insights {insightCount > 0 && `(${insightCount})`}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="use-cases" className="flex-1 min-h-0 mt-0 overflow-y-auto">
          <div className="px-4 py-4">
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
                  {pipelineProgress.extraction
                    ? 'Extraktion abgeschlossen. Use Cases erscheinen nach der Generierung.'
                    : 'Noch keine Use Cases generiert. Teile ein Interview-Transkript im Chat, um die Analyse zu starten.'}
                </p>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="insights" className="flex-1 min-h-0 mt-0 overflow-y-auto">
          <div className="px-4 py-4">
            {extraction ? (
              <InsightDisplay data={extraction} />
            ) : (
              <div className="flex items-center justify-center h-64 text-center px-4">
                <p className="text-muted-foreground">
                  Noch keine Insights extrahiert. Teile ein Interview-Transkript im Chat, um die Analyse zu starten.
                </p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
