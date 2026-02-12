'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ChatView } from '@/components/chat-view';
import { ResultsPanel } from '@/components/results-panel';
import { ExtractionResult } from '@/types/insights';
import { RankedUseCase } from '@/types/pipeline';

interface ChatPanelLayoutProps {
  clientId: string;
  clientName: string;
  clientIndustry: string;
}

export function ChatPanelLayout({ clientId, clientName, clientIndustry }: ChatPanelLayoutProps) {
  const [extraction, setExtraction] = useState<ExtractionResult | null>(null);
  const [rankedUseCases, setRankedUseCases] = useState<RankedUseCase[] | null>(null);
  const [pipelineProgress, setPipelineProgress] = useState<{
    extraction: boolean;
    generation: boolean;
    evaluation: boolean;
    ranking: boolean;
  }>({ extraction: false, generation: false, evaluation: false, ranking: false });

  // Poll for results
  useEffect(() => {
    async function fetchResults() {
      try {
        const res = await fetch(`/api/clients/${clientId}/results`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.results) {
          if (data.results.extraction) setExtraction(data.results.extraction);
          if (data.results.ranking) {
            setRankedUseCases(data.results.ranking.rankedUseCases);
          }
          // Derive pipeline progress from what exists
          setPipelineProgress({
            extraction: !!data.results.extraction,
            generation: !!data.results.use_cases,
            evaluation: !!data.results.evaluated_use_cases,
            ranking: !!data.results.ranking,
          });
        }
      } catch {
        // Silently fail -- panel shows empty states
      }
    }

    fetchResults(); // Initial load
    const interval = setInterval(fetchResults, 5000); // Poll every 5s
    return () => clearInterval(interval);
  }, [clientId]);

  return (
    <div className="flex flex-col h-screen">
      {/* Shared Header */}
      <header className="border-b border-border px-6 py-3 flex items-center gap-4">
        <Link
          href="/"
          className="text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-lg font-semibold">{clientName}</h1>
        <Badge variant="secondary" className="text-xs">
          {clientIndustry}
        </Badge>
      </header>

      {/* Split Layout: Chat + Panel */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left: Chat (30%) */}
        <div className="w-[30%] min-w-0 border-r border-border">
          <ChatView
            clientId={clientId}
            clientName={clientName}
            hideHeader={true}
          />
        </div>

        {/* Right: Results Panel (70%) */}
        <div className="flex-1 min-w-0 overflow-hidden">
          <ResultsPanel
            extraction={extraction}
            rankedUseCases={rankedUseCases}
            pipelineProgress={pipelineProgress}
          />
        </div>
      </div>
    </div>
  );
}
