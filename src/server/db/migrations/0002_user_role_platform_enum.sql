PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`role` text DEFAULT 'user' NOT NULL,
	`must_change_password` integer DEFAULT false NOT NULL,
	`provisioned_by` text,
	`banned` integer DEFAULT false NOT NULL,
	`ban_reason` text,
	`ban_expires` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text
);
--> statement-breakpoint
INSERT INTO `__new_user`("id", "name", "email", "email_verified", "image", "role", "must_change_password", "provisioned_by", "banned", "ban_reason", "ban_expires", "created_at", "updated_at", "deleted_at", "deleted_by") SELECT "id", "name", "email", "email_verified", "image", "role", "must_change_password", "provisioned_by", "banned", "ban_reason", "ban_expires", "created_at", "updated_at", "deleted_at", "deleted_by" FROM `user`;--> statement-breakpoint
DROP TABLE `user`;--> statement-breakpoint
ALTER TABLE `__new_user` RENAME TO `user`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE INDEX `idx_user_role_active` ON `user` (`role`) WHERE "user"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_user_provisioned_by_active` ON `user` (`provisioned_by`) WHERE "user"."deleted_at" IS NULL AND "user"."provisioned_by" IS NOT NULL;