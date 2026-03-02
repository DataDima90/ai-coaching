'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAppShell } from '@/components/app-shell';
import { ResultsPanel } from '@/components/results-panel';
import { ClientSourceSummary } from '@/types/sources';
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
  const [sources, setSources] = useState<ClientSourceSummary[]>([]);
  const [research, setResearch] = useState<ClientResearch | null>(null);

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

  // Poll for sources + research
  useEffect(() => {
    async function fetchData() {
      try {
        const [sourcesRes, researchRes] = await Promise.all([
          fetch(`/api/clients/${clientId}/sources`),
          fetch(`/api/clients/${clientId}/research`),
        ]);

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
    <ResultsPanel
      clientId={clientId}
      clientName={clientName}
      clientIndustry={clientIndustry}
      sources={sources}
      research={research}
      onSourcesChange={refreshSources}
    />
  );
}
