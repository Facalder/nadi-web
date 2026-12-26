CREATE INDEX `idx_pos_tx_ws_updated` ON `pos_transactions` (`workspace_id`,`updated_at`) WHERE "pos_transactions"."deleted_at" IS NULL;
