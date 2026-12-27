ALTER TABLE ai_chat_messages ADD COLUMN status TEXT NOT NULL DEFAULT 'complete';
CREATE INDEX IF NOT EXISTS idx_ai_chat_messages_ws_status ON ai_chat_messages (workspace_id, status, created_at) WHERE deleted_at IS NULL;
