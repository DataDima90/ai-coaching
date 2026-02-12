// Agent identity for chat messages (extends v1.0 AgentId)
export type AgentIdentity = 'coordinator' | 'extractor' | 'generator' | 'evaluator' | 'ranker';

// Agent display colors for DESIGN-02
export const AGENT_COLORS: Record<AgentIdentity, string> = {
  coordinator: '#A78BFA', // purple-400
  extractor: '#60A5FA',  // blue-400
  generator: '#34D399',  // green-400
  evaluator: '#FBBF24',  // amber-400
  ranker: '#F87171',     // red-400
};

export const AGENT_LABELS: Record<AgentIdentity, string> = {
  coordinator: 'Coordinator',
  extractor: 'Extractor',
  generator: 'Generator',
  evaluator: 'Evaluator',
  ranker: 'Ranker',
};

// Chat message stored in Supabase
export interface ChatMessage {
  id: string;           // UUID
  client_id: string;    // FK to clients table
  role: 'user' | 'assistant';
  content: string;      // Message text (may contain markdown)
  agent_identity?: AgentIdentity;  // Which agent produced this (null for user)
  created_at: string;   // ISO timestamp
}

// Input for saving a message
export interface SaveMessageInput {
  client_id: string;
  role: 'user' | 'assistant';
  content: string;
  agent_identity?: AgentIdentity;
}
