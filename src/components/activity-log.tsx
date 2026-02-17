'use client';

import { useEffect, useRef } from 'react';
import { ActivityLogEntry, AgentId } from '@/types/agent';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

interface ActivityLogProps {
  entries: ActivityLogEntry[];
  isRunning: boolean;
}

// Agent badge color mapping
const agentColors: Record<AgentId, string> = {
  coordinator: 'bg-purple-500 hover:bg-purple-600',
  researcher: 'bg-cyan-500 hover:bg-cyan-600',
  extractor: 'bg-blue-500 hover:bg-blue-600',
  generator: 'bg-green-500 hover:bg-green-600',
  evaluator: 'bg-amber-500 hover:bg-amber-600',
  ranker: 'bg-red-500 hover:bg-red-600',
  synthesizer: 'bg-teal-500 hover:bg-teal-600',
};

function AgentBadge({ agent }: { agent: AgentId }) {
  return (
    <Badge className={`${agentColors[agent]} text-white capitalize`}>
      {agent}
    </Badge>
  );
}

function formatRelativeTime(timestamp: string): string {
  const now = Date.now();
  const then = new Date(timestamp).getTime();
  const diffSec = Math.floor((now - then) / 1000);

  if (diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  return `${Math.floor(diffSec / 3600)}h ago`;
}

function ActivityEntry({ entry }: { entry: ActivityLogEntry }) {
  const showReasoning =
    entry.reasoning && entry.reasoning.length > 50 && entry.reasoning !== entry.content;

  return (
    <div className="flex gap-3 p-3 border-b last:border-0">
      <div className="flex-shrink-0">
        <AgentBadge agent={entry.agent} />
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm text-foreground">{entry.content}</p>
          <div className="flex-shrink-0 flex items-center gap-2">
            {entry.durationMs && (
              <Badge variant="outline" className="text-xs">
                {entry.durationMs}ms
              </Badge>
            )}
            <span className="text-xs text-muted-foreground">
              {formatRelativeTime(entry.timestamp)}
            </span>
          </div>
        </div>

        {showReasoning && (
          <Collapsible>
            <CollapsibleTrigger className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
              <ChevronRight className="h-3 w-3" />
              Show reasoning
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <div className="text-xs text-muted-foreground bg-muted p-2 rounded whitespace-pre-wrap">
                {entry.reasoning}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </div>
  );
}

export function ActivityLog({ entries, isRunning }: ActivityLogProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new entries
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [entries.length]);

  return (
    <div className="border rounded-lg">
      <div className="p-4 border-b bg-muted/50">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          Agent Activity
          {isRunning && (
            <span className="inline-flex h-2 w-2 rounded-full bg-green-500 animate-pulse" />
          )}
        </h3>
      </div>

      <ScrollArea className="h-[500px]">
        <div className="divide-y">
          {entries.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No activity yet. Start the pipeline to see agent reasoning.
            </div>
          ) : (
            entries.map((entry) => (
              <ActivityEntry key={entry.id} entry={entry} />
            ))
          )}
          <div ref={scrollRef} />
        </div>
      </ScrollArea>
    </div>
  );
}
