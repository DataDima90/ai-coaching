'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import { useChat } from '@ai-sdk/react';
import { TextStreamChatTransport } from 'ai';
import type { UIMessage } from 'ai';
import { ChatMessage } from '@/components/chat-message';
import { ChatInput, FileAttachment } from '@/components/chat-input';
import { ChatMessage as ChatMessageType } from '@/types/chat';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

interface ChatViewProps {
  clientId: string;
  clientName: string;
  hideHeader?: boolean;
}

export function ChatView({ clientId, clientName, hideHeader }: ChatViewProps) {
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(
    () => new TextStreamChatTransport({
      api: '/api/chat',
      body: { clientId },
    }),
    [clientId]
  );

  const { messages, status, error, sendMessage, setMessages, stop } = useChat({
    id: clientId,
    transport,
  });

  // Load persisted messages on mount
  useEffect(() => {
    async function loadHistory() {
      try {
        const response = await fetch(`/api/chat/messages?clientId=${clientId}`);
        if (!response.ok) throw new Error('Failed to load messages');

        const data = await response.json();
        const persistedMessages = data.messages as ChatMessageType[];

        // Map Supabase ChatMessage[] to AI SDK UIMessage[] format
        const mappedMessages: UIMessage[] = persistedMessages.map((msg) => ({
          id: msg.id,
          role: msg.role,
          parts: [
            {
              type: 'text' as const,
              text: msg.content,
            },
          ],
        }));

        setMessages(mappedMessages);
      } catch (error) {
        console.error('Failed to load chat history:', error);
      } finally {
        setIsLoadingHistory(false);
      }
    }

    loadHistory();
  }, [clientId, setMessages]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, status]);

  const handleSend = (content: string, attachment?: FileAttachment) => {
    if (attachment) {
      const prefix = content ? `${content}\n\n` : 'Bitte analysiere folgendes Transkript:\n\n';
      sendMessage({ text: `${prefix}---\n${attachment.name}\n---\n${attachment.content}` });
    } else {
      sendMessage({ text: content });
    }
  };

  const isLoading = status === 'submitted' || status === 'streaming';

  // Show typing indicator when agent is working but hasn't produced text yet
  // This covers: initial response, between tool calls, during tool execution
  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
  const lastMessageHasContent = lastMessage?.parts?.some(
    (p) => (p.type === 'text' && p.text.trim()) || p.type === 'tool-invocation'
  );
  const showTypingIndicator = isLoading && (!lastMessage || lastMessage.role === 'user' || !lastMessageHasContent);

  // Parse error message for user-friendly display
  const errorMessage = error
    ? error.message.includes('credit balance')
      ? 'Anthropic API Credits aufgebraucht. Bitte unter console.anthropic.com aufladen.'
      : error.message.includes('API key')
        ? 'Anthropic API Key fehlt oder ist ungueltig. Bitte .env.local pruefen.'
        : `Fehler: ${error.message}`
    : null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      {!hideHeader && (
        <header className="border-b border-border px-6 py-4 flex items-center">
          <Link href="/" className="text-muted-foreground hover:text-foreground mr-4">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-lg font-semibold">{clientName}</h1>
            <p className="text-xs text-muted-foreground">AI Consultant Chat</p>
          </div>
        </header>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-4 py-6">
          {isLoadingHistory ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-muted-foreground">Konversation wird geladen...</div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-center">
              <h2 className="text-xl font-semibold mb-2">Starte eine Konversation mit dem AI Coordinator</h2>
              <p className="text-muted-foreground max-w-md">
                Stelle Fragen zur AI-Strategie oder fuege ein Interview-Transkript zur Analyse ein.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                  agentIdentity="coordinator"
                  isStreaming={isLoading && message.id === lastMessage?.id}
                />
              ))}
              {showTypingIndicator && (
                <ChatMessage
                  message={{ id: 'typing', role: 'assistant', parts: [{ type: 'text' as const, text: '' }] }}
                  agentIdentity="coordinator"
                  isStreaming={true}
                />
              )}
              {errorMessage && (
                <div className="flex justify-center animate-in fade-in duration-200">
                  <div className="bg-destructive/10 border border-destructive/20 text-destructive rounded-lg px-4 py-3 max-w-md text-sm text-center">
                    {errorMessage}
                  </div>
                </div>
              )}
              <div ref={scrollRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input area */}
      <div className="border-t border-border px-4 py-4">
        <div className="max-w-3xl mx-auto">
          <ChatInput onSend={handleSend} isLoading={isLoading} onStop={stop} />
        </div>
      </div>
    </div>
  );
}
