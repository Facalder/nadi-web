ALTER TABLE `workspaces` ADD `latitude` real;
--> statement-breakpoint
ALTER TABLE `workspaces` ADD `longitude` real;
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `address` text;
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `latitude` real;
--> statement-breakpoint
ALTER TABLE `suppliers` ADD `longitude` real;
--> statement-breakpoint
CREATE TABLE `supplier_prices` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`supplier_id` text NOT NULL,
	`product_id` text NOT NULL,
	`unit_price_idr` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_supplier_prices_ws_product` ON `supplier_prices` (`workspace_id`,`product_id`,`created_at`) WHERE "supplier_prices"."deleted_at" IS NULL;
