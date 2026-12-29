CREATE TABLE IF NOT EXISTS `platform_broadcasts` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`subject` text NOT NULL,
	`message` text NOT NULL,
	`status` text DEFAULT 'sending' NOT NULL,
	`last_error_code` text,
	`lease_expires_at` integer,
	`created_by` text REFERENCES `user`(`id`) ON DELETE SET NULL,
	`completed_at` integer,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch() * 1000) NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_platform_broadcasts_status_created` ON `platform_broadcasts` (`status`, `created_at`);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `platform_broadcast_deliveries` (
	`broadcast_id` text NOT NULL REFERENCES `platform_broadcasts`(`id`) ON DELETE CASCADE,
	`user_id` text NOT NULL REFERENCES `user`(`id`) ON DELETE CASCADE,
	`status` text DEFAULT 'pending' NOT NULL,
	`attempts` integer DEFAULT 0 NOT NULL,
	`batch_key` text,
	`claimed_at` integer,
	`error_code` text,
	`sent_at` integer,
	PRIMARY KEY (`broadcast_id`, `user_id`)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_broadcast_deliveries_status` ON `platform_broadcast_deliveries` (`broadcast_id`, `status`, `attempts`);
