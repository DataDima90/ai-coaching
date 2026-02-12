-- Create messages table for chat persistence
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  agent_identity TEXT CHECK (agent_identity IS NULL OR agent_identity IN ('coordinator', 'extractor', 'generator', 'evaluator', 'ranker')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index for efficient message loading by client and time
CREATE INDEX idx_messages_client_created ON messages(client_id, created_at ASC);

-- Add comment
COMMENT ON TABLE messages IS 'Chat messages for client conversations with AI consultant';
