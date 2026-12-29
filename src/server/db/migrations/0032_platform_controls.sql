CREATE TABLE IF NOT EXISTS `platform_settings` (
	`id` text PRIMARY KEY NOT NULL,
	`maintenance_mode` text DEFAULT 'normal' NOT NULL,
	`maintenance_message` text,
	`maintenance_estimated_end_at` integer,
	`maintenance_scheduled_start_at` integer,
	`maintenance_scheduled_mode` text,
	`announcement_enabled` integer DEFAULT false NOT NULL,
	`announcement_message` text,
	`announcement_tone` text DEFAULT 'info' NOT NULL,
	`announcement_expires_at` integer,
	`registration_enabled` integer DEFAULT true NOT NULL,
	`ai_global_paused` integer DEFAULT false NOT NULL,
	`ai_global_pause_reason` text,
	`support_whatsapp` text,
	`support_email` text,
	`updated_by` text REFERENCES `user`(`id`) ON DELETE SET NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
INSERT OR IGNORE INTO `platform_settings` (`id`) VALUES ('default');
