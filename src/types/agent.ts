// Agent identity and activity logging types for Phase 3 coordinator-specialist pattern

export type AgentId = 'coordinator' | 'extractor' | 'generator' | 'evaluator' | 'ranker';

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
  | ActivityLogEntry
  | { type: 'checkpoint'; completedStages: import('./pipeline').CompletedStages }
  | { type: 'done'; data: import('./pipeline').PipelineResult }
  | { type: 'error'; message: string };
