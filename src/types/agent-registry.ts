import type { AgentId } from './agent';
import type { AgentProfile } from './agent-profile';
import type { ExtractionResult } from './insights';
import type { UseCase, EvaluatedUseCase, RankingResult, DimensionScore } from './pipeline';
import type { ClientResearch } from './research';
import type { AusgangslageExtractionResult } from './ausgangslage';

// ── Input Types ──

export type InputType =
  | 'transcript'
  | 'questionnaire'
  | 'notes'
  | 'document'
  | 'pain-points'
  | 'use-cases'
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
  extraction?: ExtractionResult;
  ausgangslage?: AusgangslageExtractionResult; // SCOUT v2 output
  useCases?: UseCase[];
  prismResult?: PrismResult;
  evaluatedUseCases?: EvaluatedUseCase[];
  ranking?: RankingResult;
}

// ── PRISM Combined Result (Evaluate + Rank in one call) ──

export interface EvaluatedAndRankedUseCase {
  useCaseId: string;
  feasibility: DimensionScore;
  businessImpact: DimensionScore;
  technicalComplexity: DimensionScore;
  openQuestions: string[];
  risks: string[];
  rank: number;
  isTopFive: boolean;
  compositeScore: number;
  rankingRationale: string;
}

export interface PrismResult {
  evaluatedAndRankedUseCases: EvaluatedAndRankedUseCase[];
  methodology: string;
  clientPriorities: string[];
  scoringBreakdown: {
    feasibilityWeight: number;
    businessImpactWeight: number;
    technicalComplexityWeight: number;
  };
}

// ── Client Data Summary (for sequence availability checks) ──

export interface ClientDataSummary {
  hasResearch: boolean;
  hasExtraction: boolean;
  hasUseCases: boolean;
  hasEvaluations: boolean;
  hasRankings: boolean;
  useCaseCount: number;
  painPointCount: number;
}

// ── Agent Sequence ──

export interface AgentSequence {
  id: string;
  name: string;
  description: string;
  agents: AgentId[];
  inputTypes: InputType[];
  availableWhen: (data: ClientDataSummary) => boolean;
}

// ── Sequence Result ──

export interface SequenceResult {
  success: boolean;
  sequenceId: string;
  completedAgents: AgentId[];
  failedAgent?: AgentId;
  state: SequenceState;
  summary: string;
  totalDurationMs: number;
  error?: string;
}
