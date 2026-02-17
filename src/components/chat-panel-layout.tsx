'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ChatView } from '@/components/chat-view';
import { ResultsPanel } from '@/components/results-panel';
import { ThemeToggle } from '@/components/theme-toggle';
import { ExtractionResult } from '@/types/insights';
import { UseCase, EvaluatedUseCase, RankedUseCase } from '@/types/pipeline';
import { StrategicSynthesis } from '@/types/synthesis';
import { ClientSource } from '@/types/sources';
import { ClientResearch } from '@/types/research';

interface ChatPanelLayoutProps {
  clientId: string;
  clientName: string;
  clientIndustry: string;
}

export function ChatPanelLayout({ clientId, clientName, clientIndustry }: ChatPanelLayoutProps) {
  const [extraction, setExtraction] = useState<ExtractionResult | null>(null);
  const [useCases, setUseCases] = useState<UseCase[] | null>(null);
  const [evaluatedUseCases, setEvaluatedUseCases] = useState<EvaluatedUseCase[] | null>(null);
  const [rankedUseCases, setRankedUseCases] = useState<RankedUseCase[] | null>(null);
  const [synthesis, setSynthesis] = useState<StrategicSynthesis | null>(null);
  const [sources, setSources] = useState<ClientSource[]>([]);
  const [research, setResearch] = useState<ClientResearch | null>(null);
  const [pipelineProgress, setPipelineProgress] = useState<{
    extraction: boolean;
    generation: boolean;
    evaluation: boolean;
    ranking: boolean;
    synthesis: boolean;
  }>({ extraction: false, generation: false, evaluation: false, ranking: false, synthesis: false });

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
        const [resultsRes, sourcesRes, researchRes] = await Promise.all([
          fetch(`/api/clients/${clientId}/results`),
          fetch(`/api/clients/${clientId}/sources`),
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
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-sm shrink-0 z-20">
        <div className="px-4 lg:px-6 h-14 flex items-center gap-3">
          {/* Back button */}
          <Link
            href="/dashboard"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <ArrowLeft size={18} />
          </Link>

          {/* Logo */}
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-sm shadow-primary/20">
            <Sparkles className="w-4 h-4 text-primary-foreground" />
          </div>

          {/* Client info */}
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-base font-semibold truncate">{clientName}</h1>
            <Badge variant="secondary" className="text-xs shrink-0">
              {clientIndustry}
            </Badge>
          </div>

          {/* Spacer + Theme Toggle */}
          <div className="ml-auto">
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Main Split Layout */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left: Chat Panel (30%) */}
        <div className="w-[30%] min-w-[320px] max-w-[480px] h-full min-h-0 border-r border-border/50 flex flex-col bg-background/50">
          <ChatView
            clientId={clientId}
            clientName={clientName}
            hideHeader={true}
          />
        </div>

        {/* Right: Results Panel (70%) */}
        <div className="flex-1 min-w-0 min-h-0 h-full overflow-hidden bg-muted/20">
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
            onSourcesChange={refreshSources}
            research={research}
            pipelineProgress={pipelineProgress}
          />
        </div>
      </div>
    </div>
  );
}
