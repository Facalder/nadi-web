ALTER TABLE `pos_transactions` ADD `refund_shift_id` text REFERENCES `pos_shifts`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_pos_tx_ws_refund_shift` ON `pos_transactions` (`workspace_id`, `refund_shift_id`) WHERE `refund_shift_id` IS NOT NULL AND `deleted_at` IS NULL;
