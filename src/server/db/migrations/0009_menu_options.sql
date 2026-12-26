CREATE TABLE `menu_option_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`name` text NOT NULL,
	`min_select` integer DEFAULT 0 NOT NULL,
	`max_select` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_menu_option_groups_ws_name_active` ON `menu_option_groups` (`workspace_id`,`name`) WHERE "menu_option_groups"."deleted_at" is null;
--> statement-breakpoint
CREATE TABLE `menu_options` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`group_id` text NOT NULL,
	`name` text NOT NULL,
	`price_delta_idr` integer DEFAULT 0 NOT NULL,
	`ingredient_id` text,
	`ingredient_qty` integer,
	`is_active` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`group_id`) REFERENCES `menu_option_groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingredient_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_menu_options_ws_group_active` ON `menu_options` (`workspace_id`,`group_id`,`sort_order`) WHERE "menu_options"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX `idx_menu_options_ws_ingredient_active` ON `menu_options` (`workspace_id`,`ingredient_id`) WHERE "menu_options"."deleted_at" is null;
--> statement-breakpoint
CREATE TABLE `product_option_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`product_id` text NOT NULL,
	`group_id` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`group_id`) REFERENCES `menu_option_groups`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_product_option_groups_pair_active` ON `product_option_groups` (`workspace_id`,`product_id`,`group_id`) WHERE "product_option_groups"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX `idx_product_option_groups_ws_group_active` ON `product_option_groups` (`workspace_id`,`group_id`) WHERE "product_option_groups"."deleted_at" is null;
--> statement-breakpoint
ALTER TABLE `pos_transaction_items` ADD `options_json` text;
--> statement-breakpoint
ALTER TABLE `pos_transaction_items` ADD `note` text;
