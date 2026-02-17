import type { AgentId } from './agent';

// ── Static Profile (from config) ────────────────────────────

export interface AgentProfile {
  id: AgentId;
  name: string;                     // "ORION", "SCOUT", etc.
  role: string;                     // Short role label
  description: string;              // Full description for detail page
  isTeamLead: boolean;
  icon: string;                     // Lucide icon component name
  tools: AgentTool[];
  input: string;                    // What agent needs as input
  output: string;                   // What agent produces
  dependencies: {
    receivesFrom: AgentId[];        // Upstream agents
    sendsTo: AgentId[];             // Downstream agents
  };
  badges: string[];                 // Capability tags
  model: string;                    // "Claude Sonnet 4.5"
  maxTokens: number;
}

export interface AgentTool {
  name: string;                     // "extract_insights"
  description: string;              // Human-readable purpose
}

// ── Runtime Stats (from Supabase) ───────────────────────────

export interface AgentStats {
  agentId: AgentId;
  totalActions: number;             // All logged actions
  totalCompletions: number;         // Completed tool_result entries
  totalErrors: number;              // Error entries
  avgDurationMs: number | null;     // Average execution time
  lastActivity: string | null;      // ISO timestamp
}

export interface AgentActivityEntry {
  id: string;
  timestamp: string;
  agent: AgentId;
  type: string;                     // 'tool_call' | 'tool_result' | 'decision' | 'error'
  toolName?: string;
  content: string;
  durationMs?: number;
  data?: Record<string, unknown>;
  // Joined data:
  clientId?: string;
  clientName?: string;
}

export interface AgentProjectBreakdown {
  clientId: string;
  clientName: string;
  actionCount: number;
  firstActivity: string;
  lastActivity: string;
  avgDurationMs: number | null;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
