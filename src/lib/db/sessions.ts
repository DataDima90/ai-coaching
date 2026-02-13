import { supabase } from './supabase';
import {
  ChatSession,
  ChatSessionWithClient,
  CreateSessionInput,
  UpdateSessionInput,
} from '@/types/chat';

// ─── Session CRUD ─────────────────────────────────────────

export async function createSession(input: CreateSessionInput): Promise<ChatSession> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .insert({
      client_id: input.client_id ?? null,
      title: input.title ?? null,
    })
    .select('*')
    .single();

  if (error) throw new Error(`Failed to create session: ${error.message}`);
  return data as ChatSession;
}

export async function getSession(sessionId: string): Promise<ChatSession | null> {
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw new Error(`Failed to get session: ${error.message}`);
  }
  return data as ChatSession;
}

export async function updateSession(
  sessionId: string,
  input: UpdateSessionInput
): Promise<ChatSession> {
  const updates: Record<string, unknown> = {};
  if (input.title !== undefined) updates.title = input.title;
  if (input.is_archived !== undefined) updates.is_archived = input.is_archived;

  const { data, error } = await supabase
    .from('chat_sessions')
    .update(updates)
    .eq('id', sessionId)
    .select('*')
    .single();

  if (error) throw new Error(`Failed to update session: ${error.message}`);
  return data as ChatSession;
}

export async function touchSession(sessionId: string): Promise<void> {
  // Update only updated_at (triggers auto-update via DB trigger)
  const { error } = await supabase
    .from('chat_sessions')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', sessionId);

  if (error) throw new Error(`Failed to touch session: ${error.message}`);
}

export async function archiveSession(sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('chat_sessions')
    .update({ is_archived: true })
    .eq('id', sessionId);

  if (error) throw new Error(`Failed to archive session: ${error.message}`);
}

// ─── Session Queries ──────────────────────────────────────

export interface ListSessionsOptions {
  limit?: number;
  includeArchived?: boolean;
  clientId?: string; // Filter by specific client
}

export async function listSessions(
  options: ListSessionsOptions = {}
): Promise<ChatSessionWithClient[]> {
  const { limit = 50, includeArchived = false, clientId } = options;

  let query = supabase
    .from('chat_sessions')
    .select(`
      *,
      clients!left(name)
    `)
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (!includeArchived) {
    query = query.eq('is_archived', false);
  }

  if (clientId) {
    query = query.eq('client_id', clientId);
  }

  const { data, error } = await query;

  if (error) throw new Error(`Failed to list sessions: ${error.message}`);

  // Map the joined client name
  return (data ?? []).map((row) => ({
    id: row.id,
    client_id: row.client_id,
    title: row.title,
    created_at: row.created_at,
    updated_at: row.updated_at,
    is_archived: row.is_archived,
    client_name: row.clients?.name ?? undefined,
  })) as ChatSessionWithClient[];
}

export async function getRecentSessions(limit = 5): Promise<ChatSessionWithClient[]> {
  return listSessions({ limit, includeArchived: false });
}

export async function getActiveSession(): Promise<ChatSession | null> {
  // Get most recently updated non-archived session
  const { data, error } = await supabase
    .from('chat_sessions')
    .select('*')
    .eq('is_archived', false)
    .order('updated_at', { ascending: false })
    .limit(1)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // No sessions
    throw new Error(`Failed to get active session: ${error.message}`);
  }
  return data as ChatSession;
}

// ─── Session Title Generation ─────────────────────────────

export function generateSessionTitle(firstMessage: string): string {
  // Take first 50 characters, trim whitespace, add ellipsis if truncated
  const cleaned = firstMessage.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= 50) return cleaned;
  return cleaned.slice(0, 47) + '...';
}

export async function setSessionTitleFromMessage(
  sessionId: string,
  message: string
): Promise<void> {
  const title = generateSessionTitle(message);
  await updateSession(sessionId, { title });
}

// ─── Session Timeout Logic ────────────────────────────────

import { SESSION_TIMEOUT_MS } from '@/types/chat';

export function shouldStartNewSession(session: ChatSession | null): boolean {
  if (!session) return true;
  const timeSinceUpdate = Date.now() - new Date(session.updated_at).getTime();
  return timeSinceUpdate > SESSION_TIMEOUT_MS;
}
