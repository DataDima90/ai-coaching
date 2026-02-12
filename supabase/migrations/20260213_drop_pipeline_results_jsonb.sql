-- Drop the legacy JSONB-based pipeline_results table
-- All data is now stored in normalized tables:
-- extractions, pain_points, processes, opportunities,
-- client_use_cases, use_case_evaluations, use_case_rankings, client_rankings

DROP TABLE IF EXISTS pipeline_results;
