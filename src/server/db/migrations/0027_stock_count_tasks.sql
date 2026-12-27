CREATE TABLE IF NOT EXISTS stock_count_tasks (
  id TEXT PRIMARY KEY NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  expected_qty INTEGER NOT NULL,
  counted_qty INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  reason TEXT NOT NULL,
  proposal_id TEXT REFERENCES ai_action_proposals(id) ON DELETE SET NULL,
  submitted_by TEXT REFERENCES user(id) ON DELETE SET NULL,
  submitted_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_stock_count_tasks_ws_status
  ON stock_count_tasks (workspace_id, status, created_at);
