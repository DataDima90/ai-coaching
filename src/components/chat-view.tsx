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
import { AgentBadge, AGENT_THEME_CLASSES } from '@/components/agent-badge';
import type { AgentId } from '@/types/agent';
import Link from 'next/link';
import { ArrowLeft, AlertCircle, Network, Globe, ScanSearch, ShieldCheck, Map as MapIcon, Compass } from 'lucide-react';
import { cn } from '@/lib/utils';

// Large content threshold (chars) — above this, pre-upload to temp storage
const LARGE_CONTENT_THRESHOLD = 3000;
// How many chars of the original to include as preview for ORION
const PREVIEW_LENGTH = 1500;

interface ChatViewProps {
  clientId?: string;
  clientName?: string;
  hideHeader?: boolean;
}

// Agent metadata for the selector
const AGENTS: { id: AgentId; name: string; role: string; icon: React.ComponentType<{ className?: string; size?: number }>; comingSoon?: boolean }[] = [
  { id: 'coordinator', name: 'ORION', role: 'Teamleitung', icon: Network },
  { id: 'researcher', name: 'VEGA', role: 'Rechercheur', icon: Globe },
  { id: 'analyst', name: 'SCOUT', role: 'Analyst', icon: ScanSearch },
  { id: 'verifier', name: 'SENTINEL', role: 'Verifizierer', icon: ShieldCheck },
  { id: 'synthesizer', name: 'ATLAS', role: 'Synthesizer', icon: MapIcon },
  { id: 'strategist', name: 'COMPASS', role: 'Stratege', icon: Compass },
];

// Compact agent selector strip — sits just above the chat input
function AgentStrip({ activeAgent, onSelect, disabled }: {
  activeAgent: AgentId;
  onSelect: (id: AgentId) => void;
  disabled?: boolean;
}) {
  const activeData = AGENTS.find(a => a.id === activeAgent)!;
  const activeClasses = AGENT_THEME_CLASSES[activeAgent];

  return (
    <div className="flex items-center gap-1 mb-2 px-1">
      {/* Agent avatars */}
      {AGENTS.map((agent) => {
        const isActive = agent.id === activeAgent;
        const isComingSoon = agent.comingSoon;
        const classes = AGENT_THEME_CLASSES[agent.id];
        const Icon = agent.icon;

        return (
          <button
            key={agent.id}
            onClick={() => !disabled && !isComingSoon && onSelect(agent.id)}
            disabled={disabled || isComingSoon}
            className={cn(
              'relative flex items-center justify-center rounded-lg transition-all duration-200',
              isComingSoon
                ? 'w-6 h-6 opacity-20 cursor-not-allowed'
                : isActive
                  ? ['w-7 h-7 ring-1', classes.avatarBg, classes.avatarRing]
                  : 'w-6 h-6 opacity-35 hover:opacity-60 active:scale-90',
              disabled && !isComingSoon && 'cursor-not-allowed',
            )}
            title={isComingSoon ? `${agent.name} — ${agent.role} (bald verfügbar)` : `${agent.name} — ${agent.role}`}
          >
            <Icon
              size={isActive ? 13 : 11}
              className={cn(
                'transition-all duration-200',
                isActive ? classes.text : 'text-muted-foreground',
              )}
            />
          </button>
        );
      })}

      {/* Active agent label */}
      <div className={cn(
        'flex items-baseline gap-1.5 ml-1 transition-all duration-200',
      )}>
        <span className={cn('text-[10px] font-bold tracking-wider uppercase', activeClasses.text)}>
          {activeData.name}
        </span>
        <span className="text-[9px] text-muted-foreground/60">
          {activeAgent === 'coordinator' ? '' : '· Direkt'}
        </span>
      </div>
    </div>
  );
}

// Agent welcome messages for empty state
const AGENT_WELCOME: Record<AgentId, { greeting: string; description: string }> = {
  coordinator: {
    greeting: 'Hi, ich bin ORION',
    description: 'Dein Teamleiter. Stelle Fragen, analysiere Transkripte oder lass dir bei der KI-Strategie helfen.',
  },
  researcher: {
    greeting: 'Hi, ich bin VEGA',
    description: 'Dein Recherche-Spezialist. Frag mich zu Unternehmensprofilen, Branchenanalysen oder Wettbewerbslandschaften.',
  },
  analyst: {
    greeting: 'Hi, ich bin SCOUT',
    description: 'Dein Analyst. Ich analysiere Transkripte und Dokumente in 8 Dimensionen. Frag mich zu Findings oder Erkenntnissen.',
  },
  verifier: {
    greeting: 'Hi, ich bin SENTINEL',
    description: 'Dein Qualitätsprüfer. Frag mich zu Analyse-Qualität, Zitat-Genauigkeit oder fehlenden Erkenntnissen.',
  },
  synthesizer: {
    greeting: 'Hi, ich bin ATLAS',
    description: 'Dein Synthesizer. Ich ordne Erkenntnisse strategisch ein und erstelle das Gesamtbild.',
  },
  strategist: {
    greeting: 'Hi, ich bin COMPASS',
    description: 'Dein Stratege. Ich entwickle aus dem Gesamtbild konkrete Empfehlungen und Handlungsfelder. Bald verfügbar!',
  },
};

export function ChatView({ clientId, clientName, hideHeader }: ChatViewProps) {
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<AgentId>('coordinator');
  const scrollRef = useRef<HTMLDivElement>(null);
  const processedToolCallsRef = useRef<Set<string>>(new Set());
  const hasSetTitleRef = useRef(false);
  // Track which agent was active when each message was created (messageId → AgentId)
  const messageAgentMapRef = useRef<Map<string, AgentId>>(new Map());

  // Get session and panel context from AppShell
  const {
    dispatchPanelEvent,
    invalidateClientData,
    hydrated,
    currentSessionId,
    currentSession,
    startNewSession,
    shouldCreateNewSession,
    onSessionActivity,
    loadSessions,
    registerChatHandler,
    selectedContextItems,
    deselectContextItem,
    clearSelectedContext,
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

  // UNIFIED API: Always use the same endpoint, pass sessionId, clientId and selectedAgent as context
  const transport = useMemo(
    () => new DefaultChatTransport({
      api: '/api/chat/unified',
      body: {
        ...(clientId && { clientId }),
        ...(activeSessionId && { sessionId: activeSessionId }),
        ...(selectedAgent !== 'coordinator' && { selectedAgentId: selectedAgent }),
      },
    }),
    [clientId, activeSessionId, selectedAgent]
  );

  const { messages, status, error, sendMessage, setMessages, stop } = useChat({
    id: activeSessionId ?? 'chat',
    transport,
  });

  // Load persisted messages when session changes (only after hydration)
  useEffect(() => {
    if (!hydrated) return;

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
  }, [hydrated, activeSessionId, setMessages]);

  // Record agent identity for new messages as they appear
  useEffect(() => {
    for (const msg of messages) {
      if (!messageAgentMapRef.current.has(msg.id)) {
        // New message — record the currently selected agent
        messageAgentMapRef.current.set(msg.id, selectedAgent);
      }
    }
  }, [messages, selectedAgent]);

  // Helper: get the agent that was active for a given message
  const getMessageAgent = useCallback((messageId: string): AgentId => {
    return messageAgentMapRef.current.get(messageId) ?? 'coordinator';
  }, []);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, status]);

  // Extract and dispatch panel control + client data events from tool results
  useEffect(() => {
    for (const message of messages) {
      if (message.role !== 'assistant' || !message.parts) continue;

      for (const part of message.parts) {
        if (!part.type.startsWith('tool-')) continue;

        const toolPart = part as {
          type: string;
          toolCallId: string;
          state: string;
          output?: Record<string, unknown>;
        };

        if (toolPart.state !== 'output-available') continue;

        const output = toolPart.output;
        if (!output?.panelControl && !output?.clientDataChanged) continue;

        // Skip if already processed
        if (processedToolCallsRef.current.has(toolPart.toolCallId)) continue;
        processedToolCallsRef.current.add(toolPart.toolCallId);

        // Dispatch panel control event
        if (output.panelControl) {
          const event = output.panelControl as PanelControlEvent;
          console.log('[ChatView] Dispatching panel event:', event);
          dispatchPanelEvent(event);
        }

        // Invalidate client data so Dashboard/other views refetch
        if (output.clientDataChanged) {
          console.log('[ChatView] Client data changed, invalidating');
          invalidateClientData();
          dispatchPanelEvent({ type: 'refresh_data' });
        }
      }
    }
  }, [messages, dispatchPanelEvent, invalidateClientData]);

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

  const handleSend = useCallback(async (content: string, attachment?: FileAttachment) => {
    // Embed selected context items as structured preamble for ORION
    let contextPrefix = '';
    if (selectedContextItems.length > 0) {
      const itemDescriptions = selectedContextItems.map((item) =>
        `- "${item.title}" (${item.dimension ?? ''}${item.severity ? `, ${item.severity}` : ''}, ID: ${item.id})${item.description ? `: ${item.description.slice(0, 100)}` : ''}`
      ).join('\n');
      contextPrefix = `[Kontext: ${selectedContextItems.length} ausgewählte Erkenntnisse:\n${itemDescriptions}]\n\n`;
      clearSelectedContext();
    }

    const fullContent = contextPrefix + content;

    // Determine which text blob is the "large content" to potentially pre-upload.
    // Two input paths:
    //   a) ChatInput with attachment → attachment.content is the large part
    //   b) InlineSourceInput (injected string) → full text embedded in content string
    const textToCheck = attachment?.content ?? fullContent;
    const isLargeContent = textToCheck.length > LARGE_CONTENT_THRESHOLD;

    let messageContent: string;

    if (isLargeContent) {
      // Pre-upload large content to temp storage — ORION only sees a preview
      try {
        // Extract the actual document text for pre-upload
        let docText: string;
        let fileName: string;
        let preamble: string;

        if (attachment) {
          // Path A: ChatInput with file attachment
          docText = attachment.content;
          fileName = attachment.name;
          preamble = fullContent || '';
        } else {
          // Path B: InlineSourceInput injected string
          // Format: "Hier ist ein Transkript für BMW:\n\n---\nfilename\n---\n[content]"
          const headerMatch = fullContent.match(/^([\s\S]*?\n---\n)([\s\S]*?)\n---\n([\s\S]*)$/);
          if (headerMatch) {
            preamble = headerMatch[1] + headerMatch[2] + '\n---';
            fileName = headerMatch[2].trim();
            docText = headerMatch[3];
          } else {
            // No structured format — treat entire content as document
            docText = fullContent;
            fileName = 'Dokument';
            preamble = '';
          }
        }

        const wordCount = docText.split(/\s+/).filter(Boolean).length;
        const lineCount = docText.split('\n').length;
        const preview = docText.slice(0, PREVIEW_LENGTH);

        const res = await fetch('/api/temp-content', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: docText,
            metadata: { fileName, wordCount, lineCount },
          }),
        });

        if (!res.ok) throw new Error('Pre-upload failed');
        const { tempId } = await res.json();

        // Build truncated message: preamble + preview + tempId reference
        // The marker text is an explicit instruction to ORION to call save_source
        const marker = `\n\n[AKTION ERFORDERLICH: Dies ist nur ein Preview. Der vollständige Text (${wordCount} Wörter, ${lineCount} Zeilen) ist NICHT gespeichert — er liegt temporär unter tempContentId="${tempId}". Du MUSST jetzt save_source mit tempContentId="${tempId}" aufrufen, sonst geht der Text verloren!]`;
        if (attachment) {
          const userNote = preamble ? `${preamble}\n\n` : '';
          messageContent = `${userNote}---\n${fileName}\n---\n${preview}${marker}`;
        } else if (preamble) {
          messageContent = `${preamble}\n${preview}${marker}`;
        } else {
          messageContent = `${preview}${marker}`;
        }
      } catch (err) {
        console.error('Pre-upload failed, falling back to full content:', err);
        // Fallback: send full content through LLM (old behavior)
        messageContent = attachment
          ? `${fullContent ? `${fullContent}\n\n` : ''}---\n${attachment.name}\n---\n${attachment.content}`
          : fullContent;
      }
    } else {
      // Small content — send directly (no pre-upload needed)
      messageContent = attachment
        ? `${fullContent ? `${fullContent}\n\n` : ''}---\n${attachment.name}\n---\n${attachment.content}`
        : fullContent;
    }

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
  }, [activeSessionId, shouldCreateNewSession, startNewSession, clientId, currentSession?.title, updateSessionTitle, onSessionActivity, sendMessage, selectedContextItems, clearSelectedContext]);

  // Register handleSend with AppShell so external components can inject chat messages
  useEffect(() => {
    registerChatHandler((content: string) => {
      handleSend(content);
    });
    return () => registerChatHandler(null);
  }, [registerChatHandler, handleSend]);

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
        ? 'Anthropic API Key fehlt oder ist ungültig. Bitte .env.local prüfen.'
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
          <Link href="/dashboard" className="text-muted-foreground hover:text-foreground mr-4 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              {clientName ?? 'AI Consultant'}
            </h1>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">
              Chat
            </p>
          </div>
        </header>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto chat-scrollbar">
        <div className="max-w-3xl mx-auto px-4 py-6">
          {!hydrated || isLoadingHistory ? (
            /* Loading state — shown during hydration and history fetch */
            <div className="flex flex-col items-center justify-center h-64 gap-3 opacity-0 animate-fade-up">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="text-xs text-muted-foreground">Konversation wird geladen...</p>
            </div>
          ) : messages.length === 0 ? (
            /* Empty state — agent welcome (changes with selected agent) */
            <div key={selectedAgent} className="flex flex-col items-center justify-center h-64 text-center opacity-0 animate-fade-up">
              <AgentBadge agent={selectedAgent} compact />
              <h2 className="text-base font-semibold mt-3 mb-1 tracking-tight">
                {AGENT_WELCOME[selectedAgent].greeting}
              </h2>
              <p className="text-xs text-muted-foreground max-w-[280px] leading-relaxed">
                {AGENT_WELCOME[selectedAgent].description}
              </p>
              {selectedAgent !== 'coordinator' && (
                <p className="text-[10px] text-muted-foreground/50 mt-3 max-w-[240px]">
                  Direkt-Chat — deine Nachrichten gehen ohne Umweg an diesen Spezialisten.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {messages.map((message) => (
                <ChatMessage
                  key={message.id}
                  message={message}
                  agentIdentity={getMessageAgent(message.id)}
                  isStreaming={isLoading && message.id === lastMessage?.id}
                />
              ))}
              {showTypingIndicator && (
                <ChatMessage
                  message={{ id: 'typing', role: 'assistant', parts: [{ type: 'text' as const, text: '' }] }}
                  agentIdentity={selectedAgent}
                  isStreaming={true}
                />
              )}
              {errorMessage && (
                <div className="flex justify-center chat-msg-enter">
                  <div className="glass-card border border-destructive/20 rounded-xl px-4 py-3 max-w-md flex items-center gap-3">
                    <div className="w-7 h-7 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
                      <AlertCircle size={14} className="text-destructive" />
                    </div>
                    <p className="text-xs text-destructive leading-relaxed">
                      {errorMessage}
                    </p>
                  </div>
                </div>
              )}
              <div ref={scrollRef} />
            </div>
          )}
        </div>
      </div>

      {/* Input area with agent selector */}
      <div className="border-t border-border px-4 pt-2.5 pb-4">
        <div className="max-w-3xl mx-auto">
          {/* Agent selector strip — contextual, near the input */}
          <AgentStrip
            activeAgent={selectedAgent}
            onSelect={setSelectedAgent}
            disabled={isLoading}
          />
          <ChatInput
            onSend={handleSend}
            isLoading={isLoading}
            onStop={stop}
            contextItems={selectedContextItems}
            onRemoveContext={deselectContextItem}
          />
        </div>
      </div>
    </div>
  );
}
