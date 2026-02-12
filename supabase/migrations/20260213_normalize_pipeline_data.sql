-- Normalize pipeline data: SQL-native architecture for query tools
-- Migration: 20260213_normalize_pipeline_data
--
-- This creates normalized tables that mirror the JSONB structure in pipeline_results.
-- The JSONB columns remain as backup; new data is dual-written to both.

-- 1. Extractions table (1:1 with client)
CREATE TABLE extractions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_extractions_client UNIQUE (client_id)
);

CREATE INDEX idx_extractions_client ON extractions(client_id);

-- 2. Pain Points table (n:1 with extraction)
CREATE TABLE pain_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  extraction_id UUID NOT NULL REFERENCES extractions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
  quote TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pain_points_extraction ON pain_points(extraction_id);
CREATE INDEX idx_pain_points_severity ON pain_points(severity);

-- 3. Processes table (n:1 with extraction)
CREATE TABLE processes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  extraction_id UUID NOT NULL REFERENCES extractions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  steps TEXT[] NOT NULL DEFAULT '{}',
  inefficiencies TEXT[] NOT NULL DEFAULT '{}',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_processes_extraction ON processes(extraction_id);

-- 4. Opportunities table (n:1 with extraction)
CREATE TABLE opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  extraction_id UUID NOT NULL REFERENCES extractions(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  impact TEXT NOT NULL CHECK (impact IN ('high', 'medium', 'low')),
  related_pain_points TEXT[] NOT NULL DEFAULT '{}',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_opportunities_extraction ON opportunities(extraction_id);
CREATE INDEX idx_opportunities_impact ON opportunities(impact);

-- 5. Client Use Cases table (n:1 with client)
CREATE TABLE client_use_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  use_case_id TEXT NOT NULL, -- Original ID like "uc-1", "uc-2"
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  problem_statement TEXT NOT NULL,
  ai_approach TEXT NOT NULL,
  expected_benefit TEXT NOT NULL,
  source_pain_points TEXT[] NOT NULL DEFAULT '{}',
  source_processes TEXT[] NOT NULL DEFAULT '{}',
  source_opportunities TEXT[] NOT NULL DEFAULT '{}',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_client_use_case UNIQUE (client_id, use_case_id)
);

CREATE INDEX idx_client_use_cases_client ON client_use_cases(client_id);

-- 6. Use Case Evaluations table (1:1 with use case)
CREATE TABLE use_case_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  use_case_pk UUID NOT NULL REFERENCES client_use_cases(id) ON DELETE CASCADE,
  -- Feasibility dimension
  feasibility_score INT NOT NULL CHECK (feasibility_score BETWEEN 1 AND 10),
  feasibility_confidence TEXT NOT NULL CHECK (feasibility_confidence IN ('high', 'medium', 'low')),
  feasibility_rationale TEXT NOT NULL,
  -- Business Impact dimension
  business_impact_score INT NOT NULL CHECK (business_impact_score BETWEEN 1 AND 10),
  business_impact_confidence TEXT NOT NULL CHECK (business_impact_confidence IN ('high', 'medium', 'low')),
  business_impact_rationale TEXT NOT NULL,
  -- Technical Complexity dimension
  technical_complexity_score INT NOT NULL CHECK (technical_complexity_score BETWEEN 1 AND 10),
  technical_complexity_rationale TEXT NOT NULL,
  -- Additional fields
  open_questions TEXT[] NOT NULL DEFAULT '{}',
  risks TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_use_case_evaluation UNIQUE (use_case_pk)
);

CREATE INDEX idx_evaluations_use_case ON use_case_evaluations(use_case_pk);
CREATE INDEX idx_evaluations_feasibility ON use_case_evaluations(feasibility_score);
CREATE INDEX idx_evaluations_business_impact ON use_case_evaluations(business_impact_score);

-- 7. Use Case Rankings table (1:1 with use case)
CREATE TABLE use_case_rankings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  use_case_pk UUID NOT NULL REFERENCES client_use_cases(id) ON DELETE CASCADE,
  rank INT NOT NULL,
  is_top_five BOOLEAN NOT NULL DEFAULT FALSE,
  composite_score NUMERIC(5,2) NOT NULL,
  ranking_rationale TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_use_case_ranking UNIQUE (use_case_pk)
);

CREATE INDEX idx_rankings_use_case ON use_case_rankings(use_case_pk);
CREATE INDEX idx_rankings_rank ON use_case_rankings(rank);
CREATE INDEX idx_rankings_top_five ON use_case_rankings(is_top_five) WHERE is_top_five = TRUE;

-- 8. Client Rankings table (1:1 with client - ranking metadata)
CREATE TABLE client_rankings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  methodology TEXT NOT NULL,
  client_priorities TEXT[] NOT NULL DEFAULT '{}',
  feasibility_weight NUMERIC(3,2) NOT NULL DEFAULT 0.33,
  business_impact_weight NUMERIC(3,2) NOT NULL DEFAULT 0.34,
  technical_complexity_weight NUMERIC(3,2) NOT NULL DEFAULT 0.33,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_client_ranking UNIQUE (client_id)
);

CREATE INDEX idx_client_rankings_client ON client_rankings(client_id);

-- Add updated_at triggers for tables that need them
CREATE TRIGGER update_extractions_updated_at
  BEFORE UPDATE ON extractions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_client_rankings_updated_at
  BEFORE UPDATE ON client_rankings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- Helpful views for common queries

-- View: Client pipeline status with counts
CREATE VIEW client_pipeline_status AS
SELECT
  c.id AS client_id,
  c.name AS client_name,
  c.industry,
  c.current_milestone,
  c.is_active,
  e.id AS extraction_id,
  e.summary AS extraction_summary,
  (SELECT COUNT(*) FROM pain_points pp WHERE pp.extraction_id = e.id) AS pain_point_count,
  (SELECT COUNT(*) FROM processes pr WHERE pr.extraction_id = e.id) AS process_count,
  (SELECT COUNT(*) FROM opportunities op WHERE op.extraction_id = e.id) AS opportunity_count,
  (SELECT COUNT(*) FROM client_use_cases uc WHERE uc.client_id = c.id) AS use_case_count,
  (SELECT COUNT(*) FROM client_use_cases uc
   JOIN use_case_evaluations ev ON ev.use_case_pk = uc.id
   WHERE uc.client_id = c.id) AS evaluated_count,
  (SELECT COUNT(*) FROM client_use_cases uc
   JOIN use_case_rankings rk ON rk.use_case_pk = uc.id
   WHERE uc.client_id = c.id) AS ranked_count,
  cr.id IS NOT NULL AS has_ranking_metadata
FROM clients c
LEFT JOIN extractions e ON e.client_id = c.id
LEFT JOIN client_rankings cr ON cr.client_id = c.id;

-- View: Use cases with full details (evaluation + ranking)
CREATE VIEW use_cases_with_details AS
SELECT
  uc.id,
  uc.client_id,
  uc.use_case_id,
  uc.title,
  uc.description,
  uc.problem_statement,
  uc.ai_approach,
  uc.expected_benefit,
  uc.source_pain_points,
  uc.source_processes,
  uc.source_opportunities,
  -- Evaluation fields
  ev.feasibility_score,
  ev.feasibility_confidence,
  ev.feasibility_rationale,
  ev.business_impact_score,
  ev.business_impact_confidence,
  ev.business_impact_rationale,
  ev.technical_complexity_score,
  ev.technical_complexity_rationale,
  ev.open_questions,
  ev.risks,
  -- Ranking fields
  rk.rank,
  rk.is_top_five,
  rk.composite_score,
  rk.ranking_rationale
FROM client_use_cases uc
LEFT JOIN use_case_evaluations ev ON ev.use_case_pk = uc.id
LEFT JOIN use_case_rankings rk ON rk.use_case_pk = uc.id;
