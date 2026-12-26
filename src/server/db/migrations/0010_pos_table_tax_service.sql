ALTER TABLE `workspaces` ADD `tax_rate_bps` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `workspaces` ADD `service_rate_bps` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `pos_transactions` ADD `table_label` text;
--> statement-breakpoint
ALTER TABLE `pos_transactions` ADD `service_idr` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `pos_transactions` ADD `tax_idr` integer DEFAULT 0 NOT NULL;
