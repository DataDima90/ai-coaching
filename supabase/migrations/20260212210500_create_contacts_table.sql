-- Create contacts table for storing multiple contact persons per client
-- Each client can have multiple contacts (interviewees, stakeholders, etc.)

CREATE TABLE IF NOT EXISTS contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  name text NOT NULL,
  role text,                    -- e.g. "Head of IT", "CEO", "Project Manager"
  email text,
  phone text,
  notes text,                   -- Interview notes, preferences, etc.
  is_primary boolean NOT NULL DEFAULT false,  -- Primary contact for this client
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Index for querying contacts by client
CREATE INDEX IF NOT EXISTS contacts_client_id_idx ON contacts(client_id);

-- Index for finding primary contacts
CREATE INDEX IF NOT EXISTS contacts_is_primary_idx ON contacts(client_id, is_primary) WHERE is_primary = true;

-- Trigger to automatically update updated_at timestamp
CREATE TRIGGER update_contacts_updated_at
  BEFORE UPDATE ON contacts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
