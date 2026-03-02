'use client';

import { useState, useEffect, useReducer, createContext, useContext, ReactNode, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Sparkles,
  PanelLeftClose,
  PanelLeft,
  MessageSquare,
  User,
  Building2,
  RotateCcw,
  History,
  LogOut,
  Settings,
  ChevronDown,
  Bot,
  Users,
} from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { ChatView } from '@/components/chat-view';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { BeraterInfo } from '@/types/berater';
import { createClient } from '@/lib/supabase/client';
import {
  PanelState,
  PanelControlEvent,
  PanelTab,
  INITIAL_PANEL_STATE,
  panelReducer,
} from '@/types/panel-control';
import { ChatSession, ChatSessionWithClient, ChatContextItem, SESSION_TIMEOUT_MS } from '@/types/chat';

// ─── Context for shell state ──────────────────────────────

interface AppShellContextType {
  isChatCollapsed: boolean;
  toggleChat: () => void;
  currentClientId: string | null;
  currentClientName: string | null;
  setCurrentClientId: (id: string | null) => void;
  setClientContext: (clientId: string | null, clientName?: string | null) => void;
  // Panel control
  panelState: PanelState;
  dispatchPanelEvent: (event: PanelControlEvent) => void;
  // Hydration state
  hydrated: boolean;
  // Session management
  currentSessionId: string | null;
  currentSession: ChatSession | null;
  sessions: ChatSessionWithClient[];
  sessionsLoading: boolean;
  startNewSession: (clientId?: string) => Promise<ChatSession>;
  switchSession: (sessionId: string) => void;
  loadSessions: () => Promise<void>;
  shouldCreateNewSession: () => boolean;
  onSessionActivity: () => void;
  // Client data invalidation (triggers refetch in Dashboard when agents mutate data)
  clientDataVersion: number;
  invalidateClientData: () => void;
  // Chat message injection (for inline inputs outside ChatView)
  injectChatMessage: (content: string) => void;
  registerChatHandler: (handler: ((content: string) => void) | null) => void;
  // Finding selection → chat context (multi-select from panel)
  selectedContextItems: ChatContextItem[];
  selectContextItem: (item: ChatContextItem) => void;
  deselectContextItem: (id: string) => void;
  clearSelectedContext: () => void;
}

const AppShellContext = createContext<AppShellContextType | null>(null);

export function useAppShell() {
  const context = useContext(AppShellContext);
  if (!context) {
    throw new Error('useAppShell must be used within AppShell');
  }
  return context;
}

// ─── Main AppShell Component ──────────────────────────────

interface AppShellProps {
  children: ReactNode;
}

// localStorage keys for persistent UI state
const STORAGE_KEY_CHAT_COLLAPSED = 'app-shell:chat-collapsed';
const STORAGE_KEY_SESSION_ID = 'app-shell:session-id';

export function AppShell({ children }: AppShellProps) {
  const [isChatCollapsed, setIsChatCollapsed] = useState(false);
  const [currentClientId, setCurrentClientId] = useState<string | null>(null);
  const [currentClientName, setCurrentClientName] = useState<string | null>(null);
  const [isSessionsOpen, setIsSessionsOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [currentBerater, setCurrentBerater] = useState<BeraterInfo | null>(null);

  // Client data invalidation — increment to trigger refetch in Dashboard
  const [clientDataVersion, setClientDataVersion] = useState(0);
  const invalidateClientData = useCallback(() => {
    setClientDataVersion((v) => v + 1);
  }, []);

  // Session state
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  const [sessions, setSessions] = useState<ChatSessionWithClient[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  const [panelState, baseDispatchPanelEvent] = useReducer(panelReducer, INITIAL_PANEL_STATE);
  const pathname = usePathname();
  const router = useRouter();

  // Hydrate from localStorage on mount (avoids SSR mismatch)
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    try {
      const storedCollapsed = localStorage.getItem(STORAGE_KEY_CHAT_COLLAPSED);
      if (storedCollapsed === 'true') setIsChatCollapsed(true);
      const storedSession = localStorage.getItem(STORAGE_KEY_SESSION_ID);
      if (storedSession) setCurrentSessionId(storedSession);
    } catch {}
    setHydrated(true);
  }, []);

  // Persist isChatCollapsed to localStorage (skip before hydration)
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY_CHAT_COLLAPSED, String(isChatCollapsed)); } catch {}
  }, [isChatCollapsed, hydrated]);

  // Persist currentSessionId to localStorage (skip before hydration)
  useEffect(() => {
    if (!hydrated) return;
    try {
      if (currentSessionId) {
        localStorage.setItem(STORAGE_KEY_SESSION_ID, currentSessionId);
      } else {
        localStorage.removeItem(STORAGE_KEY_SESSION_ID);
      }
    } catch {}
  }, [currentSessionId, hydrated]);

  // Set client context from child pages (replaces props)
  const setClientContext = useCallback((clientId: string | null, clientName?: string | null) => {
    setCurrentClientId(clientId);
    setCurrentClientName(clientName ?? null);
  }, []);

  // Clear client context when navigating away from client pages
  useEffect(() => {
    if (!pathname?.startsWith('/clients/')) {
      setCurrentClientId(null);
      setCurrentClientName(null);
    }
  }, [pathname]);

  // Read initialTab from URL search params
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const validTabs: PanelTab[] = ['übersicht', 'profil', 'erkenntnisse', 'gesamtbild', 'strategie', 'roadmap', 'daten', 'artefakte'];
    if (tab && validTabs.includes(tab as PanelTab)) {
      baseDispatchPanelEvent({ type: 'navigate_tab', tab: tab as PanelTab });
    }
  }, [pathname]);

  // Load current berater info
  useEffect(() => {
    const loadBerater = async () => {
      try {
        const response = await fetch('/api/berater/me');
        if (response.ok) {
          const data = await response.json();
          setCurrentBerater(data);
        }
      } catch {
        // Ignore errors - user might not be logged in
      }
    };
    loadBerater();
  }, []);

  // Handle logout
  const handleLogout = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const toggleChat = () => setIsChatCollapsed((prev) => !prev);

  // ─── Session Management ─────────────────────────────────

  const isLoadingRef = useRef(false);

  const loadSessions = useCallback(async () => {
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;
    setSessionsLoading(true);
    try {
      const response = await fetch('/api/sessions?recent=true');
      if (!response.ok) throw new Error('Failed to load sessions');
      const data = await response.json();
      setSessions(data.sessions ?? []);
      setSessionsLoaded(true);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    } finally {
      isLoadingRef.current = false;
      setSessionsLoading(false);
    }
  }, []);

  const startNewSession = useCallback(async (sessionClientId?: string): Promise<ChatSession> => {
    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId: sessionClientId }),
      });
      if (!response.ok) throw new Error('Failed to create session');
      const data = await response.json();
      const newSession = data.session as ChatSession;

      setCurrentSessionId(newSession.id);
      setCurrentSession(newSession);

      // Refresh sessions list
      loadSessions();

      return newSession;
    } catch (error) {
      console.error('Failed to create session:', error);
      throw error;
    }
  }, [loadSessions]);

  const switchSession = useCallback((sessionId: string) => {
    const session = sessions.find((s) => s.id === sessionId);
    setCurrentSessionId(sessionId);
    setCurrentSession(session ?? null);

    // If session has a client, navigate to that client
    if (session?.client_id && session.client_id !== currentClientId) {
      router.push(`/clients/${session.client_id}`);
    }

    setIsSessionsOpen(false);
  }, [sessions, currentClientId, router]);

  const shouldCreateNewSession = useCallback((): boolean => {
    // If we have an ID but session object hasn't loaded yet, don't create a new one
    if (currentSessionId && !currentSession) return false;
    if (!currentSession) return true;
    const timeSinceUpdate = Date.now() - new Date(currentSession.updated_at).getTime();
    return timeSinceUpdate > SESSION_TIMEOUT_MS;
  }, [currentSessionId, currentSession]);

  const onSessionActivity = useCallback(() => {
    if (!currentSessionId) return;
    // Touch session to update updated_at (fire-and-forget)
    fetch(`/api/sessions/${currentSessionId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ touch: true }),
    }).catch(() => {});

    // Update local state
    if (currentSession) {
      setCurrentSession({
        ...currentSession,
        updated_at: new Date().toISOString(),
      });
    }
  }, [currentSessionId, currentSession]);

  // Load sessions on mount
  useEffect(() => {
    if (!sessionsLoaded) {
      loadSessions();
    }
  }, [sessionsLoaded, loadSessions]);

  // Refresh sessions when dropdown opens
  useEffect(() => {
    if (isSessionsOpen) {
      loadSessions();
    }
  }, [isSessionsOpen, loadSessions]);

  // Resolve currentSession from sessions list (handles hydration from localStorage)
  useEffect(() => {
    if (!sessionsLoaded || sessions.length === 0) return;

    if (currentSessionId) {
      // We have an ID (e.g. from localStorage) — find the matching session object
      const match = sessions.find((s) => s.id === currentSessionId);
      if (match && match.id !== currentSession?.id) {
        setCurrentSession(match);
      }
    } else {
      // No session ID — pick the most recent one if still within timeout
      const mostRecent = sessions[0];
      const timeSinceUpdate = Date.now() - new Date(mostRecent.updated_at).getTime();
      if (timeSinceUpdate <= SESSION_TIMEOUT_MS) {
        setCurrentSessionId(mostRecent.id);
        setCurrentSession(mostRecent);
      }
    }
  }, [sessionsLoaded, sessions, currentSessionId, currentSession?.id]);

  // ─── Chat Message Injection ────────────────────────────
  const chatHandlerRef = useRef<((content: string) => void) | null>(null);

  const registerChatHandler = useCallback((handler: ((content: string) => void) | null) => {
    chatHandlerRef.current = handler;
  }, []);

  const injectChatMessage = useCallback((content: string) => {
    // Expand chat if collapsed
    if (isChatCollapsed) {
      setIsChatCollapsed(false);
    }
    // Small delay to let chat panel expand before injecting
    setTimeout(() => {
      if (chatHandlerRef.current) {
        chatHandlerRef.current(content);
      }
    }, isChatCollapsed ? 350 : 0);
  }, [isChatCollapsed]);

  // ─── Finding Selection → Chat Context ──────────────────
  const [selectedContextItems, setSelectedContextItems] = useState<ChatContextItem[]>([]);

  const selectContextItem = useCallback((item: ChatContextItem) => {
    setSelectedContextItems((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      if (exists) return prev.filter((i) => i.id !== item.id);
      // Auto-expand chat when adding a finding as context
      if (!exists && isChatCollapsed) setIsChatCollapsed(false);
      return [...prev, item];
    });
  }, [isChatCollapsed]);

  const deselectContextItem = useCallback((id: string) => {
    setSelectedContextItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearSelectedContext = useCallback(() => {
    setSelectedContextItems([]);
  }, []);

  // Enhanced dispatch that handles navigation for switch_client events
  // MUST be useCallback — child components use this in useEffect deps
  const dispatchPanelEvent = useCallback((event: PanelControlEvent) => {
    // Handle navigation events
    if (event.type === 'switch_client') {
      if (event.clientId) {
        // Navigate to client page with optional tab parameter
        setCurrentClientId(event.clientId);
        const tabParam = event.tab ? `?tab=${event.tab}` : '';
        router.push(`/clients/${event.clientId}${tabParam}`);
      } else {
        // Navigate to dashboard
        setCurrentClientId(null);
        router.push('/dashboard');
      }
      // Don't dispatch to reducer for switch_client - the new page will handle it
      return;
    }
    // Dispatch to reducer for panel state updates
    baseDispatchPanelEvent(event);
  }, [router]);

  // Determine if we're on a client page
  const isClientPage = pathname?.startsWith('/clients/');

  // Close dropdowns when clicking outside
  useEffect(() => {
    if (!isSessionsOpen && !isUserMenuOpen) return;
    const handleClick = () => {
      setIsSessionsOpen(false);
      setIsUserMenuOpen(false);
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [isSessionsOpen, isUserMenuOpen]);

  const handleNewChat = async () => {
    try {
      await startNewSession(currentClientId ?? undefined);
      setIsSessionsOpen(false);
    } catch (error) {
      console.error('Failed to start new chat:', error);
    }
  };

  return (
    <AppShellContext.Provider
      value={{
        isChatCollapsed,
        toggleChat,
        currentClientId,
        currentClientName,
        setCurrentClientId,
        setClientContext,
        panelState,
        dispatchPanelEvent,
        // Hydration state
        hydrated,
        // Client data invalidation
        clientDataVersion,
        invalidateClientData,
        // Session management
        currentSessionId,
        currentSession,
        sessions,
        sessionsLoading,
        startNewSession,
        switchSession,
        loadSessions,
        shouldCreateNewSession,
        onSessionActivity,
        injectChatMessage,
        registerChatHandler,
        selectedContextItems,
        selectContextItem,
        deselectContextItem,
        clearSelectedContext,
      }}
    >
      <div className="flex flex-col h-screen bg-background">
        {/* ─── Header ─────────────────────────────────────── */}
        <header className="h-14 bg-background shrink-0 z-30">
          <div className="h-full px-4 flex items-center">
            {/* Left section: Logo + Chat Controls */}
            <div className="flex items-center gap-2">
              {/* Logo */}
              <Link href="/dashboard" className="flex items-center gap-2.5 hover:opacity-80 transition-opacity">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-sm shadow-primary/20">
                  <Sparkles className="w-4 h-4 text-primary-foreground" />
                </div>
                <span className="text-sm font-semibold hidden sm:block">AI Consultant</span>
              </Link>

              {/* Divider */}
              <div className="w-px h-6 bg-border mx-2" />

              {/* Sessions Dropdown */}
              <div className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:text-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsSessionsOpen(!isSessionsOpen);
                  }}
                  title="Chat-Historie"
                >
                  <History size={18} />
                </Button>

                {/* Sessions Dropdown Content */}
                {isSessionsOpen && (
                  <div
                    className="absolute top-full left-0 mt-1 w-72 bg-background rounded-lg border border-border/50 shadow-xl py-1 z-50"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                      <span>Letzte Chats</span>
                      {sessionsLoading && (
                        <span className="text-xs text-muted-foreground/50">...</span>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {sessions.length === 0 ? (
                        <div className="px-3 py-4 text-center text-sm text-muted-foreground">
                          Noch keine Chats vorhanden
                        </div>
                      ) : (
                        sessions.slice(0, 5).map((session) => (
                          <button
                            key={session.id}
                            onClick={() => switchSession(session.id)}
                            className={cn(
                              'w-full flex items-center gap-3 px-3 py-2 text-left hover:bg-muted/50 transition-colors',
                              currentSessionId === session.id && 'bg-primary/10'
                            )}
                          >
                            <div className="w-8 h-8 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
                              {session.client_name ? (
                                <Building2 size={14} className="text-primary" />
                              ) : (
                                <MessageSquare size={14} className="text-muted-foreground" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium truncate">
                                {session.title || 'Neuer Chat'}
                              </div>
                              <div className="text-xs text-muted-foreground truncate flex items-center gap-1">
                                {session.client_name && (
                                  <>
                                    <span className="font-medium">{session.client_name}</span>
                                    <span>·</span>
                                  </>
                                )}
                                <span>{formatRelativeTime(session.updated_at)}</span>
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                    {/* Show All Link */}
                    <div className="border-t border-border/50 mt-1 pt-1">
                      <Link
                        href="/chats"
                        className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                        onClick={() => setIsSessionsOpen(false)}
                      >
                        <History size={14} />
                        <span>Alle Chats anzeigen</span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* New Chat Button */}
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-foreground"
                onClick={handleNewChat}
                title="Chat neustarten"
              >
                <RotateCcw size={18} />
              </Button>

              {/* Chat Collapse Toggle (near chat) */}
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleChat}
                className="text-muted-foreground hover:text-foreground"
                title={isChatCollapsed ? 'Chat einblenden' : 'Chat ausblenden'}
              >
                {isChatCollapsed ? <PanelLeft size={20} /> : <PanelLeftClose size={20} />}
              </Button>
            </div>

            {/* Center: Client Name (if on client page) */}
            {isClientPage && currentClientName && (
              <div className="flex items-center gap-2 ml-4">
                <span className="text-muted-foreground">/</span>
                <span className="text-sm font-medium">{currentClientName}</span>
              </div>
            )}

            {/* Spacer */}
            <div className="flex-1" />

            {/* Right side: Theme + User Menu */}
            <div className="flex items-center gap-1.5">
              <ThemeToggle />

              {/* User Menu */}
              <div className="relative">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground hover:text-foreground gap-2 px-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsUserMenuOpen(!isUserMenuOpen);
                  }}
                >
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                    <User size={14} className="text-primary" />
                  </div>
                  {currentBerater && (
                    <>
                      <span className="hidden sm:block text-sm font-medium truncate max-w-[120px]">
                        {currentBerater.name}
                      </span>
                      <ChevronDown size={14} className="hidden sm:block" />
                    </>
                  )}
                </Button>

                {/* User Dropdown Menu */}
                {isUserMenuOpen && (
                  <div
                    className="absolute top-full right-0 mt-1 w-56 bg-background rounded-lg border border-border/50 shadow-xl py-1 z-50"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* User Info */}
                    {currentBerater && (
                      <div className="px-3 py-2 border-b border-border/50">
                        <p className="text-sm font-medium truncate">{currentBerater.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{currentBerater.email}</p>
                      </div>
                    )}

                    {/* Team Links */}
                    <Link
                      href="/dashboard/agents"
                      className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <Bot size={14} />
                      <span>Mein Agent-Team</span>
                    </Link>
                    <Link
                      href="/dashboard/team"
                      className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                      onClick={() => setIsUserMenuOpen(false)}
                    >
                      <Users size={14} />
                      <span>Berater-Team</span>
                    </Link>

                    <div className="border-t border-border/50 my-1" />

                    {/* Admin Link */}
                    {currentBerater?.role === 'admin' && (
                      <Link
                        href="/admin"
                        className="flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <Settings size={14} />
                        <span>Admin</span>
                      </Link>
                    )}

                    {/* Logout */}
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                    >
                      <LogOut size={14} />
                      <span>Abmelden</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* ─── Main Content Area ──────────────────────────── */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Chat Panel (collapsible) */}
          <div
            className={cn(
              'h-full bg-background flex flex-col transition-all duration-300 ease-in-out overflow-hidden shrink-0',
              isChatCollapsed ? 'w-0 min-w-0 opacity-0' : 'w-[320px]'
            )}
          >
            <ChatView
              clientId={currentClientId ?? undefined}
              clientName={currentClientName ?? undefined}
              hideHeader={true}
            />
          </div>

          {/* Main Content Panel Wrapper */}
          <div className="flex-1 min-w-0 min-h-0 h-full p-2 overflow-hidden">
            <div
              className={cn(
                'relative h-full w-full rounded-2xl overflow-hidden',
                // Subtle shadow
                'shadow-lg shadow-black/[0.03] dark:shadow-black/[0.15]',
                // Subtle border
                'ring-1 ring-black/[0.04] dark:ring-white/[0.05]'
              )}
            >
              {/* Background layers */}
              <div className="absolute inset-0 bg-background" />
              <div className="absolute inset-0 bg-muted/30 dark:bg-muted/10" />
              <div className="absolute inset-0 gradient-mesh pointer-events-none" />
              <div className="absolute inset-0 grain pointer-events-none" />

              {/* Content */}
              <div className="relative h-full w-full z-10">
                {children}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShellContext.Provider>
  );
}

// ─── Utilities ────────────────────────────────────────────

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 1) return 'gerade eben';
  if (diffMins < 60) return `vor ${diffMins} Min.`;
  if (diffHours < 24) return `vor ${diffHours} Std.`;
  if (diffDays === 1) return 'gestern';
  if (diffDays < 7) return `vor ${diffDays} Tagen`;
  return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' });
}
