'use client';

import { AgentBadge } from '@/components/agent-badge';
import { AgentIdentity } from '@/types/chat';
import ReactMarkdown from 'react-markdown';

interface ChatMessageProps {
  message: {
    id: string;
    role: 'user' | 'assistant';
    content: string;
  };
  agentIdentity?: AgentIdentity;
  isStreaming?: boolean;
}

export function ChatMessage({ message, agentIdentity, isStreaming }: ChatMessageProps) {
  const { role, content } = message;

  // Show typing indicator for streaming with empty content
  if (isStreaming && !content) {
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

  if (role === 'user') {
    return (
      <div className="flex justify-end animate-in fade-in slide-in-from-bottom-2 duration-200">
        <div className="bg-primary/10 rounded-lg px-4 py-3 max-w-[80%] whitespace-pre-wrap">
          {content}
        </div>
      </div>
    );
  }

  // Assistant message
  return (
    <div className="flex flex-col gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
      <AgentBadge agent={agentIdentity || 'coordinator'} />
      <div className="bg-card/50 rounded-lg px-4 py-3 max-w-[85%]">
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
                // Check if it's a code block (has className like 'language-*')
                const isInline = !className;
                if (isInline) {
                  return (
                    <code
                      className="bg-muted rounded px-1.5 py-0.5 font-mono text-sm"
                      {...props}
                    >
                      {children}
                    </code>
                  );
                }
                // Code block
                return (
                  <code
                    className={`block bg-muted rounded p-3 font-mono text-sm overflow-x-auto ${className}`}
                    {...props}
                  >
                    {children}
                  </code>
                );
              },
              pre: ({ children }) => <pre className="mb-2">{children}</pre>,
              strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
              em: ({ children }) => <em className="italic">{children}</em>,
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}
