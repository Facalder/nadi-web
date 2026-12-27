ALTER TABLE `notifications` ADD `event_key` text NOT NULL DEFAULT 'legacy';--> statement-breakpoint
ALTER TABLE `notifications` ADD `source_module` text NOT NULL DEFAULT 'system';--> statement-breakpoint
ALTER TABLE `notifications` ADD `dedup_key` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `request_id` text;--> statement-breakpoint
ALTER TABLE `notifications` ADD `email_status` text NOT NULL DEFAULT 'none';--> statement-breakpoint
CREATE INDEX `idx_notifications_ws_dedup` ON `notifications` (`workspace_id`, `dedup_key`, `created_at`);--> statement-breakpoint
CREATE INDEX `idx_notifications_ws_event` ON `notifications` (`workspace_id`, `event_key`, `created_at`);--> statement-breakpoint
CREATE INDEX `idx_notification_reads_user` ON `notification_reads` (`user_id`, `notification_id`);
