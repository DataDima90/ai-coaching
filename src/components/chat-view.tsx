'use client';

import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import type { UIMessage } from 'ai';
import { ChatMessage } from '@/components/chat-message';
import { ChatInput, FileAttachment } from '@/components/chat-input';
import { ChatMessage as ChatMessageType } from '@/types/chat';
import { PanelControlEvent } from '@/types/panel-control';
import { useAppShell } from '@/components/app-shell';
import Link from 'next/link';
import { ArrowLeft, LayoutDashboard, MessageSquare } from 'lucide-react';

interface ChatViewProps {
  clientId?: string;
  clientName?: string;
  hideHeader?: boolean;
}

export function ChatView({ clientId, clientName, hideHeader }: ChatViewProps) {
  // Dashboard mode when no clientId is provided
  const isDashboardMode = !clientId;

  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const processedToolCallsRef = useRef<Set<string>>(new Set());
  const hasSetTitleRef = useRef(false);

  // Get session and panel context from AppShell
  const {
    dispatchPanelEvent,
    currentSessionId,
    currentSession,
    startNewSession,
    shouldCreateNewSession,
    onSessionActivity,
    loadSessions,
  } = useAppShell();

  // Track the session we're actually using for chat
  const [activeSessionId, setActiveSessionId] = useState<string | null>(currentSessionId);

  // Sync with context session changes
  useEffect(() => {
    if (currentSessionId !== activeSessionId) {
      setActiveSessionId(currentSessionId);
      hasSetTitleRef.current = false;
    }
  }, [currentSessionId, activeSessionId]);

  // UNIFIED API: Always use the same endpoint, pass sessionId and clientId as context
  const transport = useMemo(
    () => new DefaultChatTransport({
      api: '/api/chat/unified',
      body: {
        ...(clientId && { clientId }),
        ...(activeSessionId && { sessionId: activeSessionId }),
      },
    }),
    [clientId, activeSessionId]
  );

  const { messages, status, error, sendMessage, setMessages, stop } = useChat({
    id: activeSessionId ?? (isDashboardMode ? 'dashboard' : clientId ?? 'default'),
    transport,
  });

  // Load persisted messages when session changes
  useEffect(() => {
    if (!activeSessionId) {
      setMessages([]);
      setIsLoadingHistory(false);
      return;
    }

    async function loadHistory() {
      setIsLoadingHistory(true);
      try {
        const response = await fetch(`/api/sessions/${activeSessionId}/messages`);
        if (!response.ok) throw new Error('Failed to load messages');

        const data = await response.json();
        const persistedMessages = data.messages as ChatMessageType[];

        const mappedMessages: UIMessage[] = persistedMessages.map((msg) => ({
          id: msg.id,
          role: msg.role,
          parts: [{ type: 'text' as const, text: msg.content }],
        }));

        setMessages(mappedMessages);
      } catch (error) {
        console.error('Failed to load chat history:', error);
        setMessages([]);
      } finally {
        setIsLoadingHistory(false);
      }
    }

    loadHistory();
  }, [activeSessionId, setMessages]);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, status]);

  // Extract and dispatch panel control events from tool results
  useEffect(() => {
    for (const message of messages) {
      if (message.role !== 'assistant' || !message.parts) continue;

      for (const part of message.parts) {
        // Tool parts have type like "tool-query_pain_points", "tool-control_panel", etc.
        if (!part.type.startsWith('tool-')) continue;

        const toolPart = part as {
          type: string;
          toolCallId: string;
          state: string;
          output?: Record<string, unknown>;
        };

        // Only process completed tool calls (state: "output-available")
        if (toolPart.state !== 'output-available') continue;

        const output = toolPart.output;
        if (!output?.panelControl) continue;

        // Skip if already processed
        if (processedToolCallsRef.current.has(toolPart.toolCallId)) continue;
        processedToolCallsRef.current.add(toolPart.toolCallId);

        // Dispatch the panel control event
        const event = output.panelControl as PanelControlEvent;
        console.log('[ChatView] Dispatching panel event:', event);
        dispatchPanelEvent(event);
      }
    }
  }, [messages, dispatchPanelEvent]);

  // Set session title from first user message
  const updateSessionTitle = useCallback(async (sessionId: string, content: string) => {
    if (hasSetTitleRef.current) return;
    hasSetTitleRef.current = true;

    try {
      const title = content.slice(0, 50).trim() + (content.length > 50 ? '...' : '');
      await fetch(`/api/sessions/${sessionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      });
      // Refresh sessions list to show new title
      loadSessions();
    } catch (error) {
      console.error('Failed to set session title:', error);
    }
  }, [loadSessions]);

  const handleSend = async (content: string, attachment?: FileAttachment) => {
    const messageContent = attachment
      ? `${content ? `${content}\n\n` : 'Bitte analysiere folgendes Transkript:\n\n'}---\n${attachment.name}\n---\n${attachment.content}`
      : content;

    // Check if we need a new session (first message or timeout)
    let sessionId = activeSessionId;

    if (!sessionId || shouldCreateNewSession()) {
      try {
        const newSession = await startNewSession(clientId);
        sessionId = newSession.id;
        setActiveSessionId(sessionId);
        hasSetTitleRef.current = false;
      } catch (error) {
        console.error('Failed to create session:', error);
        return;
      }
    }

    // Update session title if this is the first message
    if (!currentSession?.title) {
      updateSessionTitle(sessionId, messageContent);
    }

    // Record activity
    onSessionActivity();

    // Send the message
    sendMessage({ text: messageContent });
  };

  const isLoading = status === 'submitted' || status === 'streaming';

  const lastMessage = messages.length > 0 ? messages[messages.length - 1] : null;
  const lastMessageHasContent = lastMessage?.parts?.some(
    (p) => (p.type === 'text' && p.text?.trim()) || p.type.startsWith('tool-')
  );
  const showTypingIndicator = isLoading && (!lastMessage || lastMessage.role === 'user' || !lastMessageHasContent);

  // Log errors for debugging
  if (error) {
    console.log('[ChatView] Error:', error.message);
  }

  const errorMessage = error
    ? error.message.includes('credit balance')
      ? 'Anthropic API Credits aufgebraucht. Bitte unter console.anthropic.com aufladen.'
      : error.message.includes('API key')
        ? 'Anthropic API Key fehlt oder ist ungueltig. Bitte .env.local pruefen.'
        // Ignore abort errors during navigation
        : error.message.includes('aborted') || error.message.includes('abort')
          ? null
          : `Fehler: ${error.message}`
    : null;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      {!hideHeader && (
        <header className="border-b border-border px-6 py-4 flex items-center">
          <Link href="/dashboard" className="text-muted-foreground hover:text-foreground mr-4">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-lg font-semibold">
              {isDashboardMode ? 'AI Consultant Dashboard' : clientName}
            </h1>
            <p className="text-xs text-muted-foreground">
              {isDashboardMode ? 'Projekt-Uebersicht' : 'AI Consultant Chat'}
            </p>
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
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
                {isDashboardMode ? (
                  <LayoutDashboard className="w-7 h-7 text-primary" />
                ) : (
                  <MessageSquare className="w-7 h-7 text-primary" />
                )}
              </div>
              <h2 className="text-xl font-semibold mb-2">
                {isDashboardMode ? 'Willkommen auf dem Dashboard' : 'Starte eine Konversation'}
              </h2>
              <p className="text-muted-foreground max-w-md">
                {isDashboardMode
                  ? 'Frage nach dem Status deiner Projekte oder starte eine neue Analyse.'
                  : 'Stelle Fragen zur AI-Strategie oder fuege ein Interview-Transkript zur Analyse ein.'}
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
