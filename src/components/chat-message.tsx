'use client';

import { useState } from 'react';
import { AgentBadge } from '@/components/agent-badge';
import { AgentIdentity } from '@/types/chat';
import { FileText, ChevronDown, ChevronUp, Loader2, Check, AlertCircle } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

const TRANSCRIPT_THRESHOLD = 500; // chars — show as collapsible card
const PREVIEW_LINES = 4;

// Tool name to German display label
const TOOL_LABELS: Record<string, string> = {
  extract_insights: 'Extrahiere Insights aus Transkript',
  generate_use_cases: 'Generiere AI Use Cases',
  evaluate_use_cases: 'Bewerte Use Cases',
  rank_use_cases: 'Ranke Use Cases',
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
    <div className="bg-muted/30 border border-border rounded-lg overflow-hidden">
      <div
        className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-muted/50 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <FileText size={14} className="text-primary shrink-0" />
        <span className="text-sm font-medium flex-1 truncate">
          {name || `Transkript (${lineCount} Zeilen)`}
        </span>
        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </div>
      <div className="px-3 pb-2">
        {isExpanded ? (
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono max-h-96 overflow-y-auto">
            {content}
          </pre>
        ) : (
          <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono">
            {preview}
            {lineCount > PREVIEW_LINES && (
              <span className="text-primary/70">{'\n'}... {lineCount - PREVIEW_LINES} weitere Zeilen</span>
            )}
          </pre>
        )}
      </div>
    </div>
  );
}

// Tool invocation status card
function ToolStatusCard({ toolName, state, result }: { toolName: string; state: string; result?: unknown }) {
  const label = TOOL_LABELS[toolName] || toolName;
  const isRunning = state === 'call' || state === 'partial-call';
  const isDone = state === 'result';
  const r = result as Record<string, unknown> | undefined;
  const isFailed = isDone && r && r.success === false;

  // Build result summary text
  let summary = '';
  if (isDone && !isFailed && r) {
    if (typeof r.painPoints === 'number') {
      summary = `${r.painPoints} Pain Points, ${r.processes} Prozesse, ${r.opportunities} Opportunities`;
    } else if (typeof r.count === 'number') {
      summary = `${r.count} Ergebnisse`;
    } else if (typeof r.totalRanked === 'number') {
      summary = `${r.totalRanked} gerankt`;
    }
  }

  return (
    <div className="flex items-center gap-2 px-3 py-2 bg-muted/30 border border-border rounded-lg text-sm my-2">
      {isRunning && <Loader2 size={14} className="text-primary animate-spin shrink-0" />}
      {isDone && !isFailed && <Check size={14} className="text-green-400 shrink-0" />}
      {isFailed && <AlertCircle size={14} className="text-destructive shrink-0" />}
      <span className={isRunning ? 'text-primary' : isDone && !isFailed ? 'text-green-400' : 'text-destructive'}>
        {label}
      </span>
      {summary && (
        <span className="text-muted-foreground ml-auto">{summary}</span>
      )}
      {isFailed && typeof r?.error === 'string' && (
        <span className="text-muted-foreground ml-auto text-xs truncate max-w-48">
          {r.error}
        </span>
      )}
    </div>
  );
}

export function ChatMessage({ message, agentIdentity, isStreaming }: ChatMessageProps) {
  const { role, parts } = message;

  // Extract text and tool parts from message
  const textContent = parts
    ?.filter((p) => p.type === 'text' && p.text)
    .map((p) => p.text!)
    .join('\n') || message.content || '';

  const toolParts = parts?.filter((p) => p.type === 'tool-invocation') || [];

  // Show typing indicator for streaming with no content at all
  if (isStreaming && !textContent.trim() && toolParts.length === 0) {
    return (
      <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
        <AgentBadge agent={agentIdentity || 'coordinator'} />
        <div className="flex gap-1">
          <span className="w-2 h-2 bg-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 bg-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 bg-foreground/60 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    );
  }

  // Check if the content is a long transcript (user message only)
  const isTranscript = role === 'user' && textContent.length > TRANSCRIPT_THRESHOLD;

  if (role === 'user') {
    return (
      <div className="flex justify-end animate-in fade-in slide-in-from-bottom-2 duration-200">
        <div className="max-w-[80%]">
          {isTranscript ? (
            <TranscriptCard content={textContent} name={message.attachmentName} />
          ) : (
            <div className="bg-primary/10 rounded-lg px-4 py-3 whitespace-pre-wrap">
              {textContent}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Assistant message — render text + tool invocations
  return (
    <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
      <AgentBadge agent={agentIdentity || 'coordinator'} />
      <div className="max-w-[85%]">
        {/* Render parts in order: text and tool invocations interleaved */}
        {parts?.map((part, i) => {
          if (part.type === 'text' && part.text?.trim()) {
            return (
              <div key={i} className="bg-card/50 rounded-lg px-4 py-3 mb-2">
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown
                    components={{
                      h1: ({ children }) => <h1 className="text-xl font-bold mb-3 mt-0">{children}</h1>,
                      h2: ({ children }) => <h2 className="text-lg font-bold mb-2 mt-0">{children}</h2>,
                      h3: ({ children }) => <h3 className="text-base font-bold mb-2 mt-0">{children}</h3>,
                      p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                      ul: ({ children }) => <ul className="list-disc pl-5 mb-2 space-y-1">{children}</ul>,
                      ol: ({ children }) => <ol className="list-decimal pl-5 mb-2 space-y-1">{children}</ol>,
                      li: ({ children }) => <li className="mb-1">{children}</li>,
                      code: ({ className, children, ...props }) => {
                        const isInline = !className;
                        if (isInline) {
                          return (
                            <code className="bg-muted rounded px-1.5 py-0.5 font-mono text-sm" {...props}>
                              {children}
                            </code>
                          );
                        }
                        return (
                          <code className={`block bg-muted rounded p-3 font-mono text-sm overflow-x-auto ${className}`} {...props}>
                            {children}
                          </code>
                        );
                      },
                      pre: ({ children }) => <pre className="mb-2">{children}</pre>,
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

          if (part.type === 'tool-invocation') {
            // AI SDK 6.x: tool invocation parts have toolInvocation or direct properties
            const invocation = part.toolInvocation || part;
            const toolName = (invocation as { toolName?: string }).toolName || 'unknown';
            const state = (invocation as { state?: string }).state || 'call';
            const result = (invocation as { result?: unknown }).result;
            return (
              <ToolStatusCard key={i} toolName={toolName} state={state} result={result} />
            );
          }

          return null;
        })}

        {/* Fallback: if no parts but has content string (persisted messages) */}
        {(!parts || parts.length === 0) && textContent && (
          <div className="bg-card/50 rounded-lg px-4 py-3">
            <div className="prose prose-invert prose-sm max-w-none">
              <ReactMarkdown>{textContent}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
