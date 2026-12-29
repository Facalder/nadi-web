CREATE TABLE IF NOT EXISTS `platform_incidents` (
	`id` text PRIMARY KEY NOT NULL,
	`dedup_key` text NOT NULL,
	`kind` text NOT NULL,
	`scope` text NOT NULL,
	`severity` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`workspace_id` text REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
	`title` text NOT NULL,
	`summary` text NOT NULL,
	`cause` text NOT NULL,
	`action` text NOT NULL,
	`metrics_json` text DEFAULT '{}' NOT NULL,
	`analysis_source` text DEFAULT 'rule' NOT NULL,
	`analysis_attempts` integer DEFAULT 0 NOT NULL,
	`detection_count` integer DEFAULT 1 NOT NULL,
	`opened_at` integer NOT NULL,
	`last_detected_at` integer NOT NULL,
	`acknowledged_at` integer,
	`acknowledged_by` text REFERENCES `user`(`id`) ON DELETE SET NULL,
	`acknowledged_note` text,
	`resolved_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `uq_platform_incidents_active_key` ON `platform_incidents` (`dedup_key`) WHERE `status` <> 'resolved';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_platform_incidents_status_opened` ON `platform_incidents` (`status`, `opened_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_platform_incidents_key_resolved` ON `platform_incidents` (`dedup_key`, `resolved_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_platform_incidents_workspace` ON `platform_incidents` (`workspace_id`, `opened_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `platform_incident_receipts` (
	`incident_id` text NOT NULL REFERENCES `platform_incidents`(`id`) ON DELETE CASCADE,
	`user_id` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
	`seen_at` integer,
	`email_attempted_at` integer,
	`emailed_at` integer,
	`email_count` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY (`incident_id`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_platform_incident_receipts_user` ON `platform_incident_receipts` (`user_id`, `emailed_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `platform_watch_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`slot_key` text NOT NULL,
	`trigger` text NOT NULL,
	`status` text DEFAULT 'running' NOT NULL,
	`stores_checked` integer DEFAULT false NOT NULL,
	`opened_count` integer DEFAULT 0 NOT NULL,
	`resolved_count` integer DEFAULT 0 NOT NULL,
	`active_count` integer DEFAULT 0 NOT NULL,
	`emails_sent_count` integer DEFAULT 0 NOT NULL,
	`ai_status` text DEFAULT 'not_needed' NOT NULL,
	`model_id` text,
	`input_tokens` integer DEFAULT 0 NOT NULL,
	`output_tokens` integer DEFAULT 0 NOT NULL,
	`summary` text,
	`summary_source` text,
	`error_code` text,
	`started_at` integer NOT NULL,
	`completed_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `uq_platform_watch_runs_slot` ON `platform_watch_runs` (`slot_key`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_platform_watch_runs_started` ON `platform_watch_runs` (`started_at`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_ai_agent_runs_created` ON `ai_agent_runs` (`created_at`, `status`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_ai_chat_messages_model_created` ON `ai_chat_messages` (`created_at`) WHERE `model_id` IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_daily_rollups_date_ws` ON `daily_sales_rollups` (`business_date`, `workspace_id`);
