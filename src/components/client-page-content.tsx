'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAppShell } from '@/components/app-shell';
import { ResultsPanel } from '@/components/results-panel';
import { ExtractionResult } from '@/types/insights';
import { UseCase, EvaluatedUseCase, RankedUseCase } from '@/types/pipeline';
import { StrategicSynthesis } from '@/types/synthesis';
import { ClientSource } from '@/types/sources';
import { DimensionAnswer } from '@/types/dimensions';
import type { ClientResearch } from '@/types/research';
import type { PanelTab } from '@/types/panel-control';

interface ClientPageContentProps {
  clientId: string;
  clientName: string;
  clientIndustry: string | null;
  initialTab?: PanelTab;
}

export function ClientPageContent({ clientId, clientName, clientIndustry, initialTab }: ClientPageContentProps) {
  const { setClientContext, dispatchPanelEvent } = useAppShell();
  const [extraction, setExtraction] = useState<ExtractionResult | null>(null);
  const [useCases, setUseCases] = useState<UseCase[] | null>(null);
  const [evaluatedUseCases, setEvaluatedUseCases] = useState<EvaluatedUseCase[] | null>(null);
  const [rankedUseCases, setRankedUseCases] = useState<RankedUseCase[] | null>(null);
  const [synthesis, setSynthesis] = useState<StrategicSynthesis | null>(null);
  const [sources, setSources] = useState<ClientSource[]>([]);
  const [research, setResearch] = useState<ClientResearch | null>(null);
  const [dimensionAnswers, setDimensionAnswers] = useState<DimensionAnswer[]>([]);
  const [pipelineProgress, setPipelineProgress] = useState<{
    extraction: boolean;
    generation: boolean;
    evaluation: boolean;
    ranking: boolean;
    synthesis: boolean;
  }>({ extraction: false, generation: false, evaluation: false, ranking: false, synthesis: false });

  // Set client context in AppShell (replaces passing props to AppShell)
  useEffect(() => {
    setClientContext(clientId, clientName);
  }, [clientId, clientName, setClientContext]);

  // Set initial tab if provided via URL
  useEffect(() => {
    if (initialTab) {
      dispatchPanelEvent({ type: 'navigate_tab', tab: initialTab });
    }
  }, [initialTab, dispatchPanelEvent]);

  // Immediate refetch for dimensions (called after inline edit)
  const refreshDimensions = useCallback(async () => {
    try {
      const res = await fetch(`/api/clients/${clientId}/dimensions`);
      if (res.ok) {
        const data = await res.json();
        if (data.answers) setDimensionAnswers(data.answers);
      }
    } catch {
      // Silently fail
    }
  }, [clientId]);

  // Immediate refetch for sources (called after upload/delete)
  const refreshSources = useCallback(async () => {
    try {
      const res = await fetch(`/api/clients/${clientId}/sources`);
      if (res.ok) {
        const data = await res.json();
        if (data.sources) setSources(data.sources);
      }
    } catch {
      // Silently fail
    }
  }, [clientId]);

  // Poll for results + sources
  useEffect(() => {
    async function fetchData() {
      try {
        const [resultsRes, sourcesRes, dimensionsRes, researchRes] = await Promise.all([
          fetch(`/api/clients/${clientId}/results`),
          fetch(`/api/clients/${clientId}/sources`),
          fetch(`/api/clients/${clientId}/dimensions`),
          fetch(`/api/clients/${clientId}/research`),
        ]);

        if (resultsRes.ok) {
          const data = await resultsRes.json();
          if (data.results) {
            if (data.results.extraction) setExtraction(data.results.extraction);
            if (data.results.use_cases) setUseCases(data.results.use_cases);
            if (data.results.evaluated_use_cases) setEvaluatedUseCases(data.results.evaluated_use_cases);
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

        if (dimensionsRes.ok) {
          const data = await dimensionsRes.json();
          if (data.answers) setDimensionAnswers(data.answers);
        }

        if (researchRes.ok) {
          const data = await researchRes.json();
          if (data.research) setResearch(data.research);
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
    <ResultsPanel
      clientId={clientId}
      clientName={clientName}
      clientIndustry={clientIndustry}
      extraction={extraction}
      useCases={useCases}
      evaluatedUseCases={evaluatedUseCases}
      rankedUseCases={rankedUseCases}
      synthesis={synthesis}
      sources={sources}
      research={research}
      onSourcesChange={refreshSources}
      dimensionAnswers={dimensionAnswers}
      onDimensionsChange={refreshDimensions}
      pipelineProgress={pipelineProgress}
    />
  );
}
