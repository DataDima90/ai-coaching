import type { AgentId } from './agent';
import type { AgentProfile } from './agent-profile';
import type { ClientResearch } from './research';
import type { AusgangslageExtractionResult } from './ausgangslage';

// ── Input Types ──

export type InputType =
  | 'transcript'
  | 'questionnaire'
  | 'notes'
  | 'document'
  | 'free-text';

// ── Agent Definition ──

export interface AgentDefinition {
  id: AgentId;
  profile: AgentProfile;
  prompts: {
    pipeline: string;
    conversational: string;
  };
  inputTypes: InputType[];
  execute: (state: SequenceState, context: ExecutionContext) => Promise<AgentResult>;
}

// ── Execution Context ──

export interface ExecutionContext {
  clientId: string;
  sequenceId?: string;
  onStageStart?: (agentId: AgentId) => void;
  onStageComplete?: (agentId: AgentId, result: AgentResult) => void;
}

// ── Agent Result ──

export interface AgentResult {
  success: boolean;
  agentId: AgentId;
  summary: string;
  durationMs: number;
  error?: string;
}

// ── Sequence State (cumulative, grows as agents complete) ──

export interface SequenceState {
  source?: string;
  sourceType?: InputType;
  sourceId?: string;       // ID of saved source in client_sources
  sourceName?: string;     // Display name of the source
  research?: ClientResearch;
  ausgangslage?: AusgangslageExtractionResult;
}
