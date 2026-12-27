ALTER TABLE ai_action_proposals ADD COLUMN decision_reason TEXT;
ALTER TABLE ai_action_proposals ADD COLUMN escalated_by TEXT REFERENCES user(id) ON DELETE SET NULL;
ALTER TABLE ai_action_proposals ADD COLUMN escalated_at INTEGER;
ALTER TABLE ai_action_proposals ADD COLUMN escalated_note TEXT;
ALTER TABLE ai_action_proposals ADD COLUMN evidence_json TEXT;

ALTER TABLE workspace_ai_policies ADD COLUMN learning_reset_at INTEGER;
