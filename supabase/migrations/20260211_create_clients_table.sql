-- Create clients table for v2.0 AI Consultant Workspace
-- Stores client information with consulting milestone tracking

CREATE TABLE IF NOT EXISTS clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  industry text NOT NULL,
  current_milestone text NOT NULL DEFAULT 'onboarding'
    CHECK (current_milestone IN ('onboarding', 'ws1', 'ws2', 'ws3', 'umsetzung')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Index for filtering active/inactive clients
CREATE INDEX IF NOT EXISTS clients_is_active_idx ON clients(is_active);

-- Index for ordering by update time
CREATE INDEX IF NOT EXISTS clients_updated_at_idx ON clients(updated_at DESC);

-- Trigger to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_clients_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
