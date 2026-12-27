CREATE TABLE `media_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`r2_key` text NOT NULL,
	`category` text NOT NULL,
	`original_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`uploaded_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uploaded_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_media_assets_r2_active` ON `media_assets` (`r2_key`) WHERE `deleted_at` IS NULL;
--> statement-breakpoint
CREATE INDEX `idx_media_assets_ws_cat_created` ON `media_assets` (`workspace_id`,`category`,`created_at`) WHERE `deleted_at` IS NULL;
--> statement-breakpoint
CREATE INDEX `idx_media_assets_ws_created` ON `media_assets` (`workspace_id`,`created_at`) WHERE `deleted_at` IS NULL;
--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`recipient_user_id` text,
	`permission_scope` text,
	`category` text NOT NULL,
	`severity` text DEFAULT 'info' NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`action_url` text,
	`entity_type` text,
	`entity_id` text,
	`read_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recipient_user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_notifications_ws_created` ON `notifications` (`workspace_id`,`created_at`);
--> statement-breakpoint
CREATE INDEX `idx_notifications_ws_unread` ON `notifications` (`workspace_id`,`recipient_user_id`,`created_at`) WHERE `read_at` IS NULL;
