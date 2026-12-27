ALTER TABLE `pos_transactions` ADD `queue_number` integer;
--> statement-breakpoint
ALTER TABLE `pos_transactions` ADD `business_date` text;
--> statement-breakpoint
ALTER TABLE `pos_transactions` ADD `customer_name_snapshot` text;
--> statement-breakpoint
ALTER TABLE `pos_transactions` ADD `payment_reference` text;
--> statement-breakpoint
CREATE INDEX `idx_pos_tx_ws_bdate_queue` ON `pos_transactions` (`workspace_id`,`business_date`,`queue_number`) WHERE `deleted_at` IS NULL;
