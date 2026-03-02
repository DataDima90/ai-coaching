// Agent identity for chat messages (extends v1.0 AgentId)
export type AgentIdentity = 'coordinator' | 'researcher' | 'analyst' | 'verifier' | 'synthesizer' | 'strategist';

// Agent display colors for DESIGN-02
export const AGENT_COLORS: Record<AgentIdentity, string> = {
  coordinator: '#A78BFA', // purple-400
  researcher: '#22D3EE',  // cyan-400
  analyst: '#60A5FA',     // blue-400
  verifier: '#FB7185',    // rose-400
  synthesizer: '#34D399', // emerald-400 (ATLAS)
  strategist: '#FBBF24',  // amber-400 (COMPASS)
};

export const AGENT_LABELS: Record<AgentIdentity, string> = {
  coordinator: 'Coordinator',
  researcher: 'Researcher',
  analyst: 'Analyst',
  verifier: 'Verifier',
  synthesizer: 'Synthesizer',
  strategist: 'Strategist',
};

// ─── Chat Sessions ────────────────────────────────────────

// Session timeout for auto-restart (1 hour in ms)
export const SESSION_TIMEOUT_MS = 60 * 60 * 1000;

// Chat session stored in Supabase
export interface ChatSession {
  id: string;              // UUID
  client_id: string | null; // FK to clients table (null for dashboard-only chats)
  title: string | null;    // Auto-generated from first message
  created_at: string;      // ISO timestamp
  updated_at: string;      // ISO timestamp (for inactivity tracking)
  is_archived: boolean;    // Soft delete flag
}

// Session with client info for display
export interface ChatSessionWithClient extends ChatSession {
  client_name?: string;    // Joined from clients table
}

// Input for creating a session
export interface CreateSessionInput {
  client_id?: string;
  title?: string;
}

// Input for updating a session
export interface UpdateSessionInput {
  title?: string;
  is_archived?: boolean;
}

// Chat message stored in Supabase
export interface ChatMessage {
  id: string;                      // UUID
  client_id: string | null;        // FK to clients table (nullable with sessions)
  session_id: string | null;       // FK to chat_sessions table
  role: 'user' | 'assistant';
  content: string;                 // Message text (may contain markdown)
  agent_identity?: AgentIdentity;  // Which agent produced this (null for user)
  created_at: string;              // ISO timestamp
}

// Context item pinned to chat (multi-select from panel)
export interface ChatContextItem {
  type: 'finding';              // extensible for 'source', 'profil' etc.
  id: string;
  title: string;
  dimension?: string;           // e.g. "Strategie"
  severity?: string | null;
  description?: string;         // short context for ORION
}

// Input for saving a message
export interface SaveMessageInput {
  client_id?: string;
  session_id?: string;
  role: 'user' | 'assistant';
  content: string;
  agent_identity?: AgentIdentity;
}
