ALTER TABLE `workspaces` ADD COLUMN `logo_url` text;
--> statement-breakpoint
ALTER TABLE `workspaces` ADD COLUMN `address` text;
--> statement-breakpoint
ALTER TABLE `workspaces` ADD COLUMN `phone` text;
--> statement-breakpoint
ALTER TABLE `workspaces` ADD COLUMN `receipt_footer` text;
--> statement-breakpoint
CREATE TABLE `notification_preferences` (
	`user_id` text NOT NULL,
	`workspace_id` text NOT NULL,
	`muted_categories_json` text DEFAULT '[]' NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	PRIMARY KEY(`user_id`, `workspace_id`),
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
