import { ExtractionResult } from './insights';
import { ActivityLogEntry } from './agent';

// --- Use Case Generation Types ---

export interface UseCase {
  id: string;                      // "uc-1", "uc-2", etc.
  title: string;
  description: string;
  problemStatement: string;        // Problem-first: what specific problem this solves
  aiApproach: string;              // Specific AI/GenAI technology or technique
  expectedBenefit: string;         // Concrete expected improvement
  sourcePainPoints: string[];      // References to PainPoint titles
  sourceProcesses: string[];       // References to Process names
  sourceOpportunities: string[];   // References to Opportunity titles
}

// --- Evaluation Types ---

export interface DimensionScore {
  score: number;                   // 1-10
  confidence: 'high' | 'medium' | 'low';
  rationale: string;               // Evidence-based explanation
}

export interface UseCaseEvaluation {
  useCaseId: string;
  feasibility: DimensionScore;     // UCE-01: technical + organizational
  businessImpact: DimensionScore;  // UCE-02
  technicalComplexity: DimensionScore; // UCE-04 (higher = more complex)
  openQuestions: string[];         // UCE-03
  risks: string[];                 // UCE-03
}

export interface EvaluatedUseCase {
  useCase: UseCase;
  evaluation: UseCaseEvaluation;
}

// --- Ranking Types ---

export interface RankedUseCase {
  rank: number;
  useCase: UseCase;
  evaluation: UseCaseEvaluation;
  isTopFive: boolean;              // RNK-02
  rankingRationale: string;        // RNK-03: why this rank
  compositeScore: number;
}

export interface RankingResult {
  rankedUseCases: RankedUseCase[];
  methodology: string;             // RNK-03: transparent methodology
  clientPriorities: string[];      // Pitfall 8: extracted from transcript
  scoringBreakdown: {
    feasibilityWeight: number;
    businessImpactWeight: number;
    technicalComplexityWeight: number;
  };
}

// --- Pipeline Orchestration Types ---

export type PipelineStage =
  | 'idle'
  | 'extracting'
  | 'generating'
  | 'evaluating'
  | 'ranking'
  | 'complete'
  | 'error';

export interface PipelineResult {
  extraction: ExtractionResult;
  useCases: UseCase[];
  evaluatedUseCases: EvaluatedUseCase[];
  ranking: RankingResult;
}

export interface StageResult<T> {
  success: boolean;
  data?: T;
  errors?: string[];
}

// Intermediate results preserved between pipeline runs
export interface CompletedStages {
  extraction?: ExtractionResult;
  useCases?: UseCase[];
  evaluatedUseCases?: EvaluatedUseCase[];
  ranking?: RankingResult;
}

// Server action state for pipeline form
export interface PipelineState {
  success?: boolean;
  data?: PipelineResult;
  completedStages?: CompletedStages;   // Partial results survive errors
  currentStage?: PipelineStage;        // Where we are / where we failed
  transcript?: string;                 // Preserve transcript for retries
  activityLog?: ActivityLogEntry[];    // Agent activity log for Phase 3
  errors?: {
    transcript?: string[];
    _form?: string[];
    _stage?: string;
  };
}
