-- Create chat_sessions table for persistent chat history
CREATE TABLE IF NOT EXISTS chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  title TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_archived BOOLEAN NOT NULL DEFAULT false
);

-- Add session_id to messages table
ALTER TABLE messages
  ADD COLUMN session_id UUID REFERENCES chat_sessions(id) ON DELETE CASCADE,
  ALTER COLUMN client_id DROP NOT NULL;

-- Create indexes for efficient queries
CREATE INDEX idx_chat_sessions_client ON chat_sessions(client_id) WHERE client_id IS NOT NULL;
CREATE INDEX idx_chat_sessions_updated ON chat_sessions(updated_at DESC) WHERE NOT is_archived;
CREATE INDEX idx_chat_sessions_archived ON chat_sessions(is_archived, updated_at DESC);
CREATE INDEX idx_messages_session ON messages(session_id, created_at ASC) WHERE session_id IS NOT NULL;

-- Add trigger to auto-update updated_at
CREATE OR REPLACE FUNCTION update_chat_session_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER chat_sessions_updated_at
  BEFORE UPDATE ON chat_sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_chat_session_timestamp();

-- Add comments
COMMENT ON TABLE chat_sessions IS 'Chat sessions for grouping messages into conversations';
COMMENT ON COLUMN chat_sessions.client_id IS 'Optional client context - null for dashboard-only chats';
COMMENT ON COLUMN chat_sessions.title IS 'Auto-generated from first user message (first 50 chars)';
COMMENT ON COLUMN chat_sessions.is_archived IS 'Soft delete - archived sessions are hidden but not deleted';
COMMENT ON COLUMN messages.session_id IS 'FK to chat_sessions - groups messages into conversations';
