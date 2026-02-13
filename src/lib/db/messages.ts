import { supabase } from './supabase';
import { ChatMessage, SaveMessageInput } from '@/types/chat';

export async function saveMessage(input: SaveMessageInput): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('messages')
    .insert({
      client_id: input.client_id ?? null,
      session_id: input.session_id ?? null,
      role: input.role,
      content: input.content,
      agent_identity: input.agent_identity ?? null,
    })
    .select('*')
    .single();
  if (error) throw new Error(`Failed to save message: ${error.message}`);
  return data as ChatMessage;
}

// Load messages by client (legacy - for backward compatibility)
export async function loadMessages(clientId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('client_id', clientId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Failed to load messages: ${error.message}`);
  return (data ?? []) as ChatMessage[];
}

// Load messages by session (new preferred method)
export async function loadMessagesBySession(sessionId: string): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(`Failed to load messages: ${error.message}`);
  return (data ?? []) as ChatMessage[];
}

export async function deleteMessages(clientId: string): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .delete()
    .eq('client_id', clientId);
  if (error) throw new Error(`Failed to delete messages: ${error.message}`);
}

export async function deleteMessagesBySession(sessionId: string): Promise<void> {
  const { error } = await supabase
    .from('messages')
    .delete()
    .eq('session_id', sessionId);
  if (error) throw new Error(`Failed to delete messages: ${error.message}`);
}
