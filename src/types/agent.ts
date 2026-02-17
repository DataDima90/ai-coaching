// Agent identity and activity logging types for Phase 3 coordinator-specialist pattern

export type AgentId = 'coordinator' | 'researcher' | 'extractor' | 'generator' | 'evaluator' | 'ranker' | 'synthesizer';

export type ActivityEventType =
  | 'thinking'
  | 'decision'
  | 'tool_call'
  | 'tool_result'
  | 'checkpoint'
  | 'error';

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  agent: AgentId;
  type: ActivityEventType;
  content: string;
  reasoning?: string;
  data?: unknown;
  durationMs?: number;
}

export interface CoordinatorState {
  transcript: string;
  extraction?: import('./insights').ExtractionResult;
  useCases?: import('./pipeline').UseCase[];
  evaluatedUseCases?: import('./pipeline').EvaluatedUseCase[];
  ranking?: import('./pipeline').RankingResult;
  activityLog: ActivityLogEntry[];
}

// SSE event types sent to client
export type SSEEvent =
  | { type: 'pipeline_created'; pipelineId: string }
  | ActivityLogEntry
  | { type: 'checkpoint'; completedStages: import('./pipeline').CompletedStages }
  | { type: 'done'; data: import('./pipeline').CompletedStages }
  | { type: 'error'; message: string }
  | { type: 'notification'; observation: string; suggestion: string; severity: 'info' | 'warning' | 'suggestion' }
  | { type: 'stage_updated'; stage: string; data: unknown }
  | { type: 'cascade_started'; stages: string[] }
  | { type: 'cascade_completed' };
