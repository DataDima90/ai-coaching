'use client';

import { useState } from 'react';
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
        {/* Left: Chat */}
        <div className="flex-1 min-w-0 border-r border-border">
          <ChatView
            clientId={clientId}
            clientName={clientName}
            hideHeader={true}
          />
        </div>

        {/* Right: Results Panel */}
        <div className="w-[440px] shrink-0 overflow-hidden">
          <ResultsPanel
            extraction={extraction}
            rankedUseCases={rankedUseCases}
          />
        </div>
      </div>
    </div>
  );
}
