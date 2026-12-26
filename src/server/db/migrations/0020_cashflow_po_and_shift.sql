ALTER TABLE `cashflow_entries` ADD `shift_id` text REFERENCES pos_shifts(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `cashflow_entries` ADD `purchase_order_id` text REFERENCES purchase_orders(id) ON DELETE set null;--> statement-breakpoint
CREATE INDEX `idx_cashflow_ws_shift_active` ON `cashflow_entries` (`workspace_id`, `shift_id`) WHERE "deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uidx_cashflow_ws_po_active` ON `cashflow_entries` (`workspace_id`, `purchase_order_id`) WHERE "purchase_order_id" IS NOT NULL AND "deleted_at" IS NULL;
