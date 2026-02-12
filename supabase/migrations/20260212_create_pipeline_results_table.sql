-- Pipeline results table: stores analysis results per client
-- One row per client (upsert on subsequent analyses)
CREATE TABLE pipeline_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  extraction JSONB,
  use_cases JSONB,
  evaluated_use_cases JSONB,
  ranking JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_pipeline_results_client UNIQUE (client_id)
);

CREATE INDEX idx_pipeline_results_client ON pipeline_results(client_id);
