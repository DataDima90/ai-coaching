-- Add is_active column to berater table for suspending access
-- Allows admins to temporarily deactivate team members without deleting them

ALTER TABLE berater
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- Index for filtering active users
CREATE INDEX IF NOT EXISTS berater_is_active_idx ON berater(is_active);
