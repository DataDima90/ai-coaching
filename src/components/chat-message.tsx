'use client';

import { useState, useEffect, useRef } from 'react';
import { AgentBadge, AGENT_THEME_CLASSES } from '@/components/agent-badge';
import { AgentIdentity } from '@/types/chat';
import { AgentId } from '@/types/agent';
import { FileText, ChevronDown, ChevronUp, Loader2, Check, AlertCircle, Clock, Timer } from 'lucide-react';
import { cn } from '@/lib/utils';
import ReactMarkdown from 'react-markdown';

const TRANSCRIPT_THRESHOLD = 500;
const PREVIEW_LINES = 4;

// Tool name to German display label, agent, sub-steps, and description
const TOOL_META: Record<string, {
  label: string;
  verb: string;
  agent?: AgentId;
  steps?: string[];
}> = {
  // Pipeline tools — long-running, show agent + sub-steps
  extract_insights: {
    label: 'Erkenntnisse-Analyse',
    verb: 'Analysiert Quelle in 8 Dimensionen',
    agent: 'analyst',
    steps: [
      'Quelle wird gelesen...',
      'Reifegrad-Dimensionen werden analysiert...',
      'Kontext-Dimensionen werden extrahiert...',
      'Findings werden mit Citations versehen...',
      'Ergebnisse werden validiert...',
    ],
  },
  run_strategic_overview: {
    label: 'Gesamtbild-Analyse',
    verb: 'Erstellt strategisches Gesamtbild',
    agent: 'synthesizer',
    steps: [
      'Erkenntnisse werden geladen...',
      'Cross-dimensionale Muster werden analysiert...',
      'Spannungsfelder werden identifiziert...',
      'Hebelpunkte werden evaluiert...',
      'Synthese wird erstellt...',
    ],
  },
  run_strategy: {
    label: 'Strategie-Entwicklung',
    verb: 'Erstellt Strategie aus dem Gesamtbild',
    agent: 'strategist',
    steps: [
      'Gesamtbild wird geladen...',
      'Strategische These wird destilliert...',
      'Handlungsfelder werden priorisiert...',
      'Top 5 Empfehlungen werden gerankt...',
      'Detail pro Handlungsfeld wird erarbeitet...',
      'Connection Matrix wird aufgebaut...',
      'Szenarien werden generiert...',
    ],
  },
  run_client_research: {
    label: 'Unternehmens-Research',
    verb: 'Recherchiert Unternehmen',
    agent: 'researcher',
    steps: [
      'Unternehmensprofil wird recherchiert...',
      'Branchenanalyse wird erstellt...',
      'Wettbewerbslandschaft wird analysiert...',
      'Technologie-Reife wird eingeschätzt...',
      'KI-Potenzial wird bewertet...',
    ],
  },
  // Query tools — fast, no agent/sub-steps needed
  query_client_status: { label: 'Status-Abfrage', verb: 'Ruft Client-Status ab' },
  query_pain_points: { label: 'Pain Points', verb: 'Ruft Pain Points ab' },
  query_processes: { label: 'Prozesse', verb: 'Ruft Prozesse ab' },
  query_opportunities: { label: 'Opportunities', verb: 'Ruft Opportunities ab' },
  query_use_cases: { label: 'Use Cases', verb: 'Ruft Use Cases ab' },
  get_dashboard_overview: { label: 'Dashboard', verb: 'Lädt Übersicht' },
  control_panel: { label: 'Panel', verb: 'Steuert Panel' },
};

interface ChatMessageProps {
  message: {
    id: string;
    role: 'user' | 'assistant' | string;
    content?: string;
    attachmentName?: string;
    parts?: Array<{
      type: string;
      text?: string;
      toolInvocation?: {
        toolName: string;
        state: string;
        result?: unknown;
      };
      [key: string]: unknown;
    }>;
  };
  agentIdentity?: AgentIdentity;
  isStreaming?: boolean;
}

// Collapsible transcript card for long content
function TranscriptCard({ content, name }: { content: string; name?: string }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const lines = content.split('\n');
  const lineCount = lines.length;
  const preview = lines.slice(0, PREVIEW_LINES).join('\n');

  return (
    <div className="glass-card border border-border rounded-xl overflow-hidden">
      <div
        className="flex items-center gap-2.5 px-3.5 py-2.5 cursor-pointer hover:bg-muted/40 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <FileText size={13} className="text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium truncate block">
            {name || 'Transkript'}
          </span>
          <span className="text-[10px] text-muted-foreground">
            {lineCount} Zeilen
          </span>
        </div>
        <div className="text-muted-foreground">
          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </div>
      <div className="border-t border-border/50 px-3.5 py-2.5">
        {isExpanded ? (
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono max-h-96 overflow-y-auto elegant-scrollbar">
            {content}
          </pre>
        ) : (
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono">
            {preview}
            {lineCount > PREVIEW_LINES && (
              <span className="text-primary/60">{'\n'}... {lineCount - PREVIEW_LINES} weitere Zeilen</span>
            )}
          </pre>
        )}
      </div>
    </div>
  );
}

// Elapsed time hook for running tools
function useElapsedTime(isRunning: boolean) {
  const startRef = useRef<number>(Date.now());
  const [elapsed, setElapsed] = useState(0);
  const finalRef = useRef<number>(0);

  useEffect(() => {
    if (isRunning) {
      startRef.current = Date.now();
      const interval = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
      }, 1000);
      return () => clearInterval(interval);
    } else if (elapsed > 0) {
      finalRef.current = elapsed;
    }
  }, [isRunning]); // eslint-disable-line react-hooks/exhaustive-deps

  return isRunning ? elapsed : finalRef.current;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// Rotating sub-step text for long-running pipeline tools
function useRotatingStep(steps: string[] | undefined, isRunning: boolean, elapsed: number) {
  if (!steps || !isRunning || steps.length === 0) return null;
  // Rotate every 8 seconds through the steps
  const index = Math.min(Math.floor(elapsed / 8), steps.length - 1);
  return steps[index];
}

// Tool invocation — rich status card with timer, agent, and sub-steps
// Vercel AI SDK v6 states: input-streaming → input-available → output-available | output-error | output-denied
function ToolStatusCard({ toolName, state, result }: { toolName: string; state: string; result?: unknown }) {
  const meta = TOOL_META[toolName] || { label: toolName, verb: toolName };
  const isRunning = state === 'input-streaming' || state === 'input-available';
  const isDone = state === 'output-available';
  const r = result as Record<string, unknown> | undefined;
  const isFailed = state === 'output-error' || state === 'output-denied' || (isDone && r && r.success === false);
  const isPipelineTool = !!meta.agent;

  const elapsed = useElapsedTime(isRunning);
  const currentStep = useRotatingStep(meta.steps, isRunning, elapsed);

  // Build result summary text
  let summary = '';
  if (isDone && !isFailed && r) {
    if (typeof r.painPoints === 'number') {
      summary = `${r.painPoints} Pain Points, ${r.processes} Prozesse, ${r.opportunities} Opportunities`;
    } else if (typeof r.count === 'number') {
      summary = `${r.count} Ergebnisse`;
    } else if (typeof r.totalRanked === 'number') {
      summary = `${r.totalRanked} gerankt`;
    } else if (typeof r.themeCount === 'number') {
      summary = `${r.themeCount} Themen, ${r.connectionCount} Verbindungen`;
    }
  }

  // Compact card for query tools (fast, no need for timer/steps)
  if (!isPipelineTool) {
    return (
      <div className={cn(
        'flex items-center gap-2.5 px-3 py-2 my-1.5 rounded-lg border transition-all duration-300',
        isRunning && 'bg-primary/[0.04] border-primary/20 dark:bg-primary/[0.06]',
        isDone && !isFailed && 'bg-green-500/[0.04] border-green-500/20 dark:bg-green-500/[0.06]',
        isFailed && 'bg-destructive/[0.04] border-destructive/20',
      )}>
        <div className={cn(
          'w-6 h-6 rounded-md flex items-center justify-center shrink-0',
          isRunning && 'bg-primary/10',
          isDone && !isFailed && 'bg-green-500/10',
          isFailed && 'bg-destructive/10',
        )}>
          {isRunning && <Loader2 size={12} className="text-primary animate-spin" />}
          {isDone && !isFailed && <Check size={12} className="text-green-600 dark:text-green-400" />}
          {isFailed && <AlertCircle size={12} className="text-destructive" />}
        </div>
        <div className="flex-1 min-w-0">
          <span className={cn(
            'text-xs font-medium',
            isRunning && 'text-primary',
            isDone && !isFailed && 'text-green-600 dark:text-green-400',
            isFailed && 'text-destructive',
          )}>
            {meta.label}
          </span>
          {isRunning && (
            <span className="text-[10px] text-muted-foreground ml-1.5">{meta.verb}...</span>
          )}
        </div>
        {summary && (
          <span className="text-[10px] text-muted-foreground tabular-nums">{summary}</span>
        )}
        {isFailed && typeof r?.error === 'string' && (
          <span className="text-[10px] text-destructive/70 truncate max-w-64">{r.error}</span>
        )}
      </div>
    );
  }

  // Rich card for pipeline tools (long-running, with agent + timer + sub-steps)
  const agentClasses = meta.agent ? AGENT_THEME_CLASSES[meta.agent] : null;

  return (
    <div className={cn(
      'my-2 rounded-xl border overflow-hidden transition-all duration-300',
      isRunning && 'border-primary/25 dark:border-primary/20',
      isDone && !isFailed && 'border-green-500/25 dark:border-green-500/20',
      isFailed && 'border-destructive/25',
    )}>
      {/* Progress bar (top) */}
      {isRunning && (
        <div className="h-0.5 bg-muted overflow-hidden">
          <div className="h-full bg-primary/60 animate-progress-indeterminate" />
        </div>
      )}

      {/* Main content */}
      <div className={cn(
        'px-3.5 py-2.5',
        isRunning && 'bg-primary/[0.03] dark:bg-primary/[0.05]',
        isDone && !isFailed && 'bg-green-500/[0.03] dark:bg-green-500/[0.05]',
        isFailed && 'bg-destructive/[0.03]',
      )}>
        <div className="flex items-center gap-2.5">
          {/* Agent avatar (small) */}
          {meta.agent && (
            <AgentBadge agent={meta.agent} compact isActive={isRunning} />
          )}

          {/* Label + status */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={cn(
                'text-xs font-semibold',
                isRunning && (agentClasses?.text || 'text-primary'),
                isDone && !isFailed && 'text-green-600 dark:text-green-400',
                isFailed && 'text-destructive',
              )}>
                {meta.label}
              </span>
              {isDone && !isFailed && <Check size={11} className="text-green-600 dark:text-green-400" />}
              {isFailed && <AlertCircle size={11} className="text-destructive" />}
            </div>

            {/* Sub-step or result summary */}
            {isRunning && currentStep && (
              <p className="text-[10px] text-muted-foreground mt-0.5 transition-all duration-500">
                {currentStep}
              </p>
            )}
            {isDone && !isFailed && summary && (
              <p className="text-[10px] text-muted-foreground mt-0.5">{summary}</p>
            )}
            {isFailed && typeof r?.error === 'string' && (
              <p className="text-[10px] text-destructive/80 mt-0.5 leading-relaxed">{r.error}</p>
            )}
          </div>

          {/* Timer */}
          <div className={cn(
            'flex items-center gap-1 text-[10px] tabular-nums shrink-0',
            isRunning && 'text-muted-foreground',
            isDone && !isFailed && 'text-green-600/60 dark:text-green-400/60',
            isFailed && 'text-destructive/60',
          )}>
            {isRunning ? <Timer size={10} className="animate-pulse" /> : <Clock size={10} />}
            <span>{formatDuration(elapsed)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Typing indicator — elegant breathing dots
function TypingIndicator({ agent }: { agent: AgentId }) {
  const classes = AGENT_THEME_CLASSES[agent];
  return (
    <div className="flex gap-3 chat-msg-enter">
      <div className="pt-0.5">
        <AgentBadge agent={agent} compact isActive />
      </div>
      <div className="flex flex-col gap-1 pt-0.5">
        <AgentBadge agent={agent} nameOnly />
        <div className="flex gap-1.5 items-center">
          <span className={cn('w-1.5 h-1.5 rounded-full opacity-60 chat-dot-pulse', classes.dot)} style={{ animationDelay: '0ms' }} />
          <span className={cn('w-1.5 h-1.5 rounded-full opacity-60 chat-dot-pulse', classes.dot)} style={{ animationDelay: '200ms' }} />
          <span className={cn('w-1.5 h-1.5 rounded-full opacity-60 chat-dot-pulse', classes.dot)} style={{ animationDelay: '400ms' }} />
        </div>
      </div>
    </div>
  );
}

export function ChatMessage({ message, agentIdentity, isStreaming }: ChatMessageProps) {
  const { role, parts } = message;
  const agent = (agentIdentity || 'coordinator') as AgentId;

  // Extract text and tool parts from message
  const textContent = parts
    ?.filter((p) => p.type === 'text' && p.text)
    .map((p) => p.text!)
    .join('\n') || message.content || '';

  const toolParts = parts?.filter((p) => p.type.startsWith('tool-')) || [];

  // Show typing indicator for streaming with no content at all
  if (isStreaming && !textContent.trim() && toolParts.length === 0) {
    return <TypingIndicator agent={agent} />;
  }

  // Check if the content is a long transcript (user message only)
  const isTranscript = role === 'user' && textContent.length > TRANSCRIPT_THRESHOLD;

  // ─── User message ───────────────────────────────────────────
  if (role === 'user') {
    return (
      <div className="flex justify-end chat-msg-enter">
        <div className="max-w-[80%]">
          {isTranscript ? (
            <TranscriptCard content={textContent} name={message.attachmentName} />
          ) : (
            <div className={cn(
              'rounded-2xl rounded-br-md px-4 py-2.5 text-sm whitespace-pre-wrap leading-relaxed',
              'bg-primary/10 dark:bg-primary/[0.08]',
              'border border-primary/15 dark:border-primary/10',
            )}>
              {textContent}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── Assistant message ──────────────────────────────────────
  // Avatar and content side by side. Name, text, and tool cards
  // all sit in the same content column — perfectly aligned.
  return (
    <div className="flex gap-3 chat-msg-enter">
      {/* Avatar column */}
      <div className="pt-0.5">
        <AgentBadge agent={agent} compact isActive={isStreaming} />
      </div>

      {/* Content column — everything on the same vertical line */}
      <div className="flex-1 min-w-0 max-w-[85%]">
        {/* Agent name label */}
        <div className="mb-1">
          <AgentBadge agent={agent} nameOnly />
        </div>

        {/* Message body — text directly under name, no extra indent */}
        <div>
          {parts?.map((part, i) => {
            if (part.type === 'text' && part.text?.trim()) {
              return (
                <div key={i} className="mb-2">
                  <div className="prose prose-sm dark:prose-invert max-w-none
                    prose-p:mb-2 prose-p:last:mb-0
                    prose-headings:mb-2 prose-headings:mt-3 prose-headings:first:mt-0
                    prose-ul:mb-2 prose-ol:mb-2
                    prose-li:mb-0.5
                    prose-code:bg-muted prose-code:rounded-md prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-[0.85em]
                    prose-pre:bg-muted prose-pre:rounded-xl prose-pre:p-3.5 prose-pre:border prose-pre:border-border/50
                    prose-blockquote:border-primary/30 prose-blockquote:bg-primary/[0.03] prose-blockquote:rounded-r-lg prose-blockquote:py-0.5
                    prose-strong:text-foreground
                    prose-a:text-primary prose-a:no-underline hover:prose-a:underline
                  ">
                    <ReactMarkdown
                      components={{
                        h1: ({ children }) => <h1 className="text-lg font-bold tracking-tight">{children}</h1>,
                        h2: ({ children }) => <h2 className="text-base font-bold tracking-tight">{children}</h2>,
                        h3: ({ children }) => <h3 className="text-sm font-bold">{children}</h3>,
                        p: ({ children }) => <p className="leading-relaxed">{children}</p>,
                        ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
                        ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
                        li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                        code: ({ className, children, ...props }) => {
                          const isInline = !className;
                          if (isInline) {
                            return <code {...props}>{children}</code>;
                          }
                          return (
                            <code className={`block overflow-x-auto ${className}`} {...props}>
                              {children}
                            </code>
                          );
                        },
                        pre: ({ children }) => <pre>{children}</pre>,
                        strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                        em: ({ children }) => <em className="italic">{children}</em>,
                      }}
                    >
                      {part.text!}
                    </ReactMarkdown>
                  </div>
                </div>
              );
            }

            // Tool parts
            if (part.type.startsWith('tool-')) {
              const toolName = part.type.replace('tool-', '');

              // Hide UI-control tools
              if (toolName === 'control_panel' || toolName === 'list_clients') {
                return null;
              }

              const state = (part as { state?: string }).state || 'input-available';
              const output = (part as { output?: unknown }).output;
              return (
                <ToolStatusCard key={i} toolName={toolName} state={state} result={output} />
              );
            }

            return null;
          })}

          {/* Fallback: if no parts but has content string (persisted messages) */}
          {(!parts || parts.length === 0) && textContent && (
            <div className="prose prose-sm dark:prose-invert max-w-none prose-p:mb-2 prose-p:last:mb-0 prose-p:leading-relaxed">
              <ReactMarkdown>{textContent}</ReactMarkdown>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
