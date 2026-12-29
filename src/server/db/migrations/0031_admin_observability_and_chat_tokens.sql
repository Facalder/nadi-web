CREATE TABLE IF NOT EXISTS `system_cron_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`cron_expression` text NOT NULL,
	`status` text NOT NULL,
	`duration_ms` integer DEFAULT 0 NOT NULL,
	`expired_proposals_count` integer DEFAULT 0 NOT NULL,
	`workspaces_due_count` integer DEFAULT 0 NOT NULL,
	`workspaces_scanned_count` integer DEFAULT 0 NOT NULL,
	`workspaces_skipped_count` integer DEFAULT 0 NOT NULL,
	`workspaces_failed_count` integer DEFAULT 0 NOT NULL,
	`trash_purged_count` integer DEFAULT 0 NOT NULL,
	`error_code` text,
	`started_at` integer NOT NULL,
	`completed_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_system_cron_runs_started` ON `system_cron_runs` (`started_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `system_error_events` (
	`id` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`code` text NOT NULL,
	`status_code` integer DEFAULT 500 NOT NULL,
	`route_pattern` text NOT NULL,
	`method` text,
	`request_id` text,
	`occurrence_count` integer DEFAULT 1 NOT NULL,
	`occurred_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_system_error_events_occurred` ON `system_error_events` (`occurred_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_system_error_events_source_occurred` ON `system_error_events` (`source`, `occurred_at`);
--> statement-breakpoint
ALTER TABLE `ai_chat_messages` ADD COLUMN `model_id` text;
--> statement-breakpoint
ALTER TABLE `ai_chat_messages` ADD COLUMN `input_tokens` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `ai_chat_messages` ADD COLUMN `output_tokens` integer DEFAULT 0 NOT NULL;
