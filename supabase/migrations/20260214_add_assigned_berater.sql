-- Add assigned_berater_id column to clients table
-- Each client/project has an assigned consultant

ALTER TABLE clients
  ADD COLUMN assigned_berater_id UUID REFERENCES berater(id) ON DELETE SET NULL;

-- Index for filtering clients by assigned consultant
CREATE INDEX IF NOT EXISTS clients_assigned_berater_idx ON clients(assigned_berater_id);
