'use client';

import { useState, useEffect } from 'react';
import { AppShell } from '@/components/app-shell';
import { ResultsPanel } from '@/components/results-panel';
import { ExtractionResult } from '@/types/insights';
import { RankedUseCase } from '@/types/pipeline';
import { StrategicSynthesis } from '@/types/synthesis';
import { ClientSource } from '@/types/sources';
import type { PanelTab } from '@/types/panel-control';

interface ClientPageContentProps {
  clientId: string;
  clientName: string;
  clientIndustry: string;
  initialTab?: PanelTab;
}

export function ClientPageContent({ clientId, clientName, clientIndustry, initialTab }: ClientPageContentProps) {
  const [extraction, setExtraction] = useState<ExtractionResult | null>(null);
  const [rankedUseCases, setRankedUseCases] = useState<RankedUseCase[] | null>(null);
  const [synthesis, setSynthesis] = useState<StrategicSynthesis | null>(null);
  const [sources, setSources] = useState<ClientSource[]>([]);
  const [pipelineProgress, setPipelineProgress] = useState<{
    extraction: boolean;
    generation: boolean;
    evaluation: boolean;
    ranking: boolean;
    synthesis: boolean;
  }>({ extraction: false, generation: false, evaluation: false, ranking: false, synthesis: false });

  // Poll for results + sources
  useEffect(() => {
    async function fetchData() {
      try {
        const [resultsRes, sourcesRes] = await Promise.all([
          fetch(`/api/clients/${clientId}/results`),
          fetch(`/api/clients/${clientId}/sources`),
        ]);

        if (resultsRes.ok) {
          const data = await resultsRes.json();
          if (data.results) {
            if (data.results.extraction) setExtraction(data.results.extraction);
            if (data.results.ranking) {
              setRankedUseCases(data.results.ranking.rankedUseCases);
            }
            if (data.results.synthesis) setSynthesis(data.results.synthesis);
            setPipelineProgress({
              extraction: !!data.results.extraction,
              generation: !!data.results.use_cases,
              evaluation: !!data.results.evaluated_use_cases,
              ranking: !!data.results.ranking,
              synthesis: !!data.results.synthesis,
            });
          }
        }

        if (sourcesRes.ok) {
          const data = await sourcesRes.json();
          if (data.sources) setSources(data.sources);
        }
      } catch {
        // Silently fail -- panel shows empty states
      }
    }

    fetchData(); // Initial load
    const interval = setInterval(fetchData, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, [clientId]);

  return (
    <AppShell clientId={clientId} clientName={clientName} initialTab={initialTab}>
      <ResultsPanel
        clientName={clientName}
        clientIndustry={clientIndustry}
        extraction={extraction}
        rankedUseCases={rankedUseCases}
        synthesis={synthesis}
        sources={sources}
        pipelineProgress={pipelineProgress}
      />
    </AppShell>
  );
}
