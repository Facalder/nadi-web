CREATE TABLE `workspace_roles` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`system_key` text,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`is_system` integer DEFAULT false NOT NULL,
	`permissions_json` text DEFAULT '[]' NOT NULL,
	`max_po_amount_idr` integer,
	`max_discount_percent` integer,
	`created_by` text,
	`updated_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chk_workspace_roles_max_po" CHECK("workspace_roles"."max_po_amount_idr" IS NULL OR "workspace_roles"."max_po_amount_idr" >= 0),
	CONSTRAINT "chk_workspace_roles_max_discount" CHECK("workspace_roles"."max_discount_percent" IS NULL OR ("workspace_roles"."max_discount_percent" >= 0 AND "workspace_roles"."max_discount_percent" <= 100))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_workspace_roles_ws_slug_active` ON `workspace_roles` (`workspace_id`,`slug`) WHERE "workspace_roles"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_workspace_roles_ws_system_key_active` ON `workspace_roles` (`workspace_id`,`system_key`) WHERE "workspace_roles"."deleted_at" IS NULL AND "workspace_roles"."system_key" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_workspace_roles_ws_active_created` ON `workspace_roles` (`workspace_id`,`is_system`,`created_at`) WHERE "workspace_roles"."deleted_at" is null;--> statement-breakpoint
ALTER TABLE `user` ADD `must_change_password` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `user` ADD `provisioned_by` text;--> statement-breakpoint
CREATE INDEX `idx_user_provisioned_by_active` ON `user` (`provisioned_by`) WHERE "user"."deleted_at" IS NULL AND "user"."provisioned_by" IS NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace_members` RENAME TO `_workspace_members_old`;--> statement-breakpoint
CREATE TABLE `workspace_members` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role_id` text NOT NULL,
	`employee_code` text,
	`job_title` text,
	`extra_permissions_json` text,
	`is_active` integer DEFAULT true NOT NULL,
	`added_by` text,
	`joined_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`role_id`) REFERENCES `workspace_roles`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`added_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);--> statement-breakpoint
DROP TABLE `_workspace_members_old`;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_workspace_members_ws_user_active` ON `workspace_members` (`workspace_id`,`user_id`) WHERE "workspace_members"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_workspace_members_ws_emp_code_active` ON `workspace_members` (`workspace_id`,`employee_code`) WHERE "workspace_members"."deleted_at" IS NULL AND "workspace_members"."employee_code" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_workspace_members_user_active` ON `workspace_members` (`user_id`,`is_active`) WHERE "workspace_members"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_workspace_members_ws_active_created` ON `workspace_members` (`workspace_id`,`is_active`,`created_at`) WHERE "workspace_members"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_workspace_members_ws_role_active` ON `workspace_members` (`workspace_id`,`role_id`) WHERE "workspace_members"."deleted_at" is null;