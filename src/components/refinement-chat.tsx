'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface RefinementChatProps {
  pipelineId: string;
  stage: 'extraction' | 'generation';
  onClose: () => void;
  onStageUpdated: () => void;
}

const stageAgentNames: Record<string, string> = {
  extraction: 'Extraction Specialist',
  generation: 'Generation Specialist',
};

export function RefinementChat({ pipelineId, stage, onClose, onStageUpdated }: RefinementChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [cascading, setCascading] = useState<string[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load existing conversation history
    loadHistory();
  }, [pipelineId, stage]);

  useEffect(() => {
    // Auto-scroll to bottom
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const loadHistory = async () => {
    try {
      // Load conversation from refinement_messages via the pipeline endpoint
      // For now, start fresh each session (history persists server-side)
    } catch (err) {
      console.error('Failed to load refinement history:', err);
    }
  };

  const sendMessage = useCallback(async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const response = await fetch(`/api/pipelines/${pipelineId}/refine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage, message: userMessage }),
      });

      if (!response.ok) {
        throw new Error('Failed to send refinement request');
      }

      if (!response.body) {
        throw new Error('No response body');
      }

      // Parse SSE stream
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();

      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += value;
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (!data) continue;

          try {
            const event = JSON.parse(data);

            if (event.type === 'assistant_message') {
              setMessages((prev) => [...prev, { role: 'assistant', content: event.content }]);
            } else if (event.type === 'stage_updated') {
              setMessages((prev) => [...prev, {
                role: 'system',
                content: `Stage "${event.stage}" results updated.`,
              }]);
            } else if (event.type === 'cascade_started') {
              setCascading(event.stages);
              setMessages((prev) => [...prev, {
                role: 'system',
                content: `Re-running downstream stages: ${event.stages.join(', ')}...`,
              }]);
            } else if (event.type === 'cascade_completed') {
              setCascading([]);
              setMessages((prev) => [...prev, {
                role: 'system',
                content: 'All downstream stages updated successfully.',
              }]);
              onStageUpdated();
            } else if (event.type === 'error') {
              setMessages((prev) => [...prev, {
                role: 'system',
                content: `Error: ${event.message}`,
              }]);
            }
          } catch (parseErr) {
            console.error('Failed to parse refinement event:', parseErr);
          }
        }
      }
    } catch (err) {
      console.error('Refinement error:', err);
      setMessages((prev) => [...prev, {
        role: 'system',
        content: `Error: ${err instanceof Error ? err.message : 'Unknown error'}`,
      }]);
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, pipelineId, stage, onStageUpdated]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <Card className="border-2 border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base">Chat with {stageAgentNames[stage]}</CardTitle>
            {cascading.length > 0 && (
              <Badge variant="secondary" className="animate-pulse">
                Cascading...
              </Badge>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Messages */}
        <div ref={scrollRef} className="h-[300px] overflow-y-auto space-y-3 pr-2">
          {messages.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">
              Ask a question about the {stage} results, or provide feedback to refine them.
            </p>
          )}
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                  msg.role === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : msg.role === 'system'
                      ? 'bg-muted text-muted-foreground italic text-xs'
                      : 'bg-muted'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-muted rounded-lg px-3 py-2 text-sm animate-pulse">
                {stageAgentNames[stage]} is thinking...
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Ask the ${stageAgentNames[stage]}...`}
            rows={2}
            disabled={isLoading}
            className="resize-none"
          />
          <Button
            onClick={sendMessage}
            disabled={isLoading || !input.trim()}
            className="self-end"
          >
            Send
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
