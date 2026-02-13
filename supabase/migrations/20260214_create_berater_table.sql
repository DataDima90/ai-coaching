-- Create berater table for consultants/users
-- Links to Supabase Auth users

CREATE TABLE IF NOT EXISTS berater (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'berater' CHECK (role IN ('admin', 'berater')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for email lookups
CREATE INDEX IF NOT EXISTS berater_email_idx ON berater(email);

-- Index for role-based filtering
CREATE INDEX IF NOT EXISTS berater_role_idx ON berater(role);

-- Trigger to automatically update updated_at timestamp
CREATE TRIGGER update_berater_updated_at
  BEFORE UPDATE ON berater
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
