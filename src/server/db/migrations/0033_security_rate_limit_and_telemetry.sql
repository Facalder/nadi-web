CREATE TABLE IF NOT EXISTS `rate_limit_buckets` (
	`bucket_key` text PRIMARY KEY NOT NULL,
	`hits` integer DEFAULT 1 NOT NULL,
	`reset_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_rate_limit_buckets_reset_at` ON `rate_limit_buckets` (`reset_at`);
--> statement-breakpoint
ALTER TABLE `system_error_events` ADD COLUMN `bucket_key` text;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `uq_system_error_events_bucket` ON `system_error_events` (`bucket_key`) WHERE `bucket_key` IS NOT NULL;
