import { ExtractionResult } from './insights';
import { UseCase, EvaluatedUseCase, RankingResult } from './pipeline';
import { StrategicSynthesis } from './synthesis';

export interface PipelineResults {
  id: string;
  client_id: string;
  extraction: ExtractionResult | null;
  use_cases: UseCase[] | null;
  evaluated_use_cases: EvaluatedUseCase[] | null;
  ranking: RankingResult | null;
  synthesis: StrategicSynthesis | null;
  created_at: string;
  updated_at: string;
}
