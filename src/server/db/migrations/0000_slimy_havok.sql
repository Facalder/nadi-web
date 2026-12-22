CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_account_user_id` ON `account` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_account_provider_account` ON `account` (`provider_id`,`account_id`);--> statement-breakpoint
CREATE TABLE `ai_action_proposals` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`run_id` text NOT NULL,
	`risk_tier` integer NOT NULL,
	`action_type` text NOT NULL,
	`status` text NOT NULL,
	`dedupe_key` text NOT NULL,
	`title` text NOT NULL,
	`rationale_summary` text NOT NULL,
	`masked_evidence_refs_json` text NOT NULL,
	`estimated_impact_idr` integer DEFAULT 0 NOT NULL,
	`proposed_payload_json` text NOT NULL,
	`approved_payload_json` text,
	`target_entity_type` text,
	`target_entity_id` text,
	`expected_target_version` integer,
	`expires_at` integer,
	`decided_by` text,
	`decided_at` integer,
	`decision_note` text,
	`executed_at` integer,
	`executed_entity_type` text,
	`executed_entity_id` text,
	`idempotency_key` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`run_id`) REFERENCES `ai_agent_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`decided_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chk_ai_proposals_risk_tier" CHECK("ai_action_proposals"."risk_tier" IN (1, 2))
);
--> statement-breakpoint
CREATE INDEX `idx_ai_proposals_ws_tier_status_created` ON `ai_action_proposals` (`workspace_id`,`risk_tier`,`status`,`created_at`) WHERE "ai_action_proposals"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_ai_proposals_ws_dedupe_pending` ON `ai_action_proposals` (`workspace_id`,`dedupe_key`) WHERE "ai_action_proposals"."deleted_at" IS NULL AND "ai_action_proposals"."status" = 'pending_approval';--> statement-breakpoint
CREATE UNIQUE INDEX `uq_ai_proposals_ws_idempotency_active` ON `ai_action_proposals` (`workspace_id`,`idempotency_key`) WHERE "ai_action_proposals"."deleted_at" IS NULL AND "ai_action_proposals"."idempotency_key" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_ai_proposals_expires_pending` ON `ai_action_proposals` (`expires_at`) WHERE "ai_action_proposals"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `ai_agent_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`trigger_type` text NOT NULL,
	`triggered_by` text,
	`status` text NOT NULL,
	`model_id` text,
	`input_tokens` integer DEFAULT 0 NOT NULL,
	`output_tokens` integer DEFAULT 0 NOT NULL,
	`masked_context_digest` text,
	`error_code` text,
	`started_at` integer NOT NULL,
	`completed_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`triggered_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_ai_agent_runs_ws_created` ON `ai_agent_runs` (`workspace_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `ai_insights` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`run_id` text NOT NULL,
	`report_period` text NOT NULL,
	`insight_type` text NOT NULL,
	`health_status` text DEFAULT 'healthy' NOT NULL,
	`severity` text DEFAULT 'info' NOT NULL,
	`title` text NOT NULL,
	`summary_text` text NOT NULL,
	`metrics_json` text NOT NULL,
	`product_id` text,
	`valid_until` integer,
	`acknowledged_at` integer,
	`acknowledged_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`run_id`) REFERENCES `ai_agent_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`acknowledged_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_ai_insights_ws_period_created` ON `ai_insights` (`workspace_id`,`report_period`,`created_at`) WHERE "ai_insights"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_ai_insights_ws_type_created` ON `ai_insights` (`workspace_id`,`insight_type`,`created_at`) WHERE "ai_insights"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text,
	`request_id` text,
	`event_category` text NOT NULL,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`actor_id` text,
	`actor_role` text,
	`masked_data_refs_json` text,
	`initial_draft_json` text,
	`human_diff_json` text,
	`execution_status` text NOT NULL,
	`occurred_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`actor_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_audit_logs_occurred` ON `audit_logs` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `idx_audit_logs_ws_occurred` ON `audit_logs` (`workspace_id`,`occurred_at`);--> statement-breakpoint
CREATE INDEX `idx_audit_logs_ws_cat_occurred` ON `audit_logs` (`workspace_id`,`event_category`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `business_calendar_events` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text,
	`event_date` text NOT NULL,
	`title` text NOT NULL,
	`event_category` text NOT NULL,
	`impact_weight_bps` integer DEFAULT 10000 NOT NULL,
	`is_recurring_monthly` integer DEFAULT false NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_calendar_ws_date_active` ON `business_calendar_events` (`workspace_id`,`event_date`) WHERE "business_calendar_events"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `cashflow_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`entry_type` text DEFAULT 'expense' NOT NULL,
	`category` text DEFAULT 'uncategorized' NOT NULL,
	`description` text NOT NULL,
	`amount_idr` integer NOT NULL,
	`occurred_at` integer NOT NULL,
	`entry_source` text DEFAULT 'manual' NOT NULL,
	`import_batch_id` text,
	`source_proposal_id` text,
	`created_by` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`import_batch_id`) REFERENCES `data_imports`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`source_proposal_id`) REFERENCES `ai_action_proposals`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_cashflow_ws_type_occurred_active` ON `cashflow_entries` (`workspace_id`,`entry_type`,`occurred_at`) WHERE "cashflow_entries"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_cashflow_ws_category_active` ON `cashflow_entries` (`workspace_id`,`category`) WHERE "cashflow_entries"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `customer_message_simulations` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`proposal_id` text NOT NULL,
	`customer_id` text,
	`channel` text DEFAULT 'whatsapp_simulation' NOT NULL,
	`rendered_message` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`simulated_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`proposal_id`) REFERENCES `ai_action_proposals`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_cust_msg_sim_ws_status_created` ON `customer_message_simulations` (`workspace_id`,`status`,`created_at`) WHERE "customer_message_simulations"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_cust_msg_sim_proposal` ON `customer_message_simulations` (`proposal_id`);--> statement-breakpoint
CREATE TABLE `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`mask_code` text NOT NULL,
	`full_name` text NOT NULL,
	`phone` text,
	`email` text,
	`address` text,
	`segment_tag` text DEFAULT 'new' NOT NULL,
	`total_orders_count` integer DEFAULT 0 NOT NULL,
	`total_spent_idr` integer DEFAULT 0 NOT NULL,
	`last_transaction_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_customers_ws_mask_active` ON `customers` (`workspace_id`,`mask_code`) WHERE "customers"."deleted_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_customers_ws_phone_active` ON `customers` (`workspace_id`,`phone`) WHERE "customers"."deleted_at" IS NULL AND "customers"."phone" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_customers_ws_segment_active` ON `customers` (`workspace_id`,`segment_tag`,`last_transaction_at`) WHERE "customers"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `daily_sales_rollups` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`business_date` text NOT NULL,
	`product_id` text NOT NULL,
	`units_sold` integer DEFAULT 0 NOT NULL,
	`gross_revenue_idr` integer DEFAULT 0 NOT NULL,
	`discount_idr` integer DEFAULT 0 NOT NULL,
	`net_revenue_idr` integer DEFAULT 0 NOT NULL,
	`cogs_idr` integer DEFAULT 0 NOT NULL,
	`tx_count` integer DEFAULT 0 NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_daily_rollups_ws_date_product` ON `daily_sales_rollups` (`workspace_id`,`business_date`,`product_id`);--> statement-breakpoint
CREATE INDEX `idx_daily_rollups_ws_date` ON `daily_sales_rollups` (`workspace_id`,`business_date`);--> statement-breakpoint
CREATE TABLE `data_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`uploaded_by` text,
	`import_type` text NOT NULL,
	`original_filename` text NOT NULL,
	`r2_object_key` text NOT NULL,
	`file_sha256` text NOT NULL,
	`mime_type` text NOT NULL,
	`file_size_bytes` integer NOT NULL,
	`is_synthetic` integer DEFAULT false NOT NULL,
	`status` text DEFAULT 'uploaded' NOT NULL,
	`total_rows` integer DEFAULT 0 NOT NULL,
	`imported_rows` integer DEFAULT 0 NOT NULL,
	`failed_rows` integer DEFAULT 0 NOT NULL,
	`error_summary_json` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uploaded_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_data_imports_r2_key_active` ON `data_imports` (`r2_object_key`) WHERE "data_imports"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_data_imports_ws_status_created` ON `data_imports` (`workspace_id`,`status`,`created_at`) WHERE "data_imports"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `demand_forecasts` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`forecast_batch_id` text NOT NULL,
	`product_id` text NOT NULL,
	`target_date` text NOT NULL,
	`horizon_type` text DEFAULT 'daily' NOT NULL,
	`predicted_units` integer NOT NULL,
	`lower_bound_units` integer NOT NULL,
	`upper_bound_units` integer NOT NULL,
	`stockout_risk_score` integer DEFAULT 0 NOT NULL,
	`overstock_risk_score` integer DEFAULT 0 NOT NULL,
	`calendar_factors_json` text NOT NULL,
	`method` text DEFAULT 'weighted_calendar_ts' NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_demand_forecasts_ws_target_risk` ON `demand_forecasts` (`workspace_id`,`target_date`,`stockout_risk_score`);--> statement-breakpoint
CREATE INDEX `idx_demand_forecasts_ws_product_target` ON `demand_forecasts` (`workspace_id`,`product_id`,`target_date`);--> statement-breakpoint
CREATE TABLE `pos_shifts` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`opened_by` text,
	`closed_by` text,
	`status` text DEFAULT 'open' NOT NULL,
	`opening_cash_idr` integer DEFAULT 0 NOT NULL,
	`expected_cash_idr` integer,
	`actual_cash_idr` integer,
	`variance_idr` integer,
	`notes` text,
	`opened_at` integer NOT NULL,
	`closed_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`opened_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`closed_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_pos_shifts_ws_status_opened` ON `pos_shifts` (`workspace_id`,`status`,`opened_at`) WHERE "pos_shifts"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `pos_transaction_items` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`transaction_id` text NOT NULL,
	`product_id` text NOT NULL,
	`product_name_snapshot` text NOT NULL,
	`qty` integer NOT NULL,
	`unit_price_idr` integer NOT NULL,
	`unit_cost_idr` integer NOT NULL,
	`discount_idr` integer DEFAULT 0 NOT NULL,
	`line_total_idr` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`transaction_id`) REFERENCES `pos_transactions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_pos_tx_items_tx_id` ON `pos_transaction_items` (`workspace_id`,`transaction_id`);--> statement-breakpoint
CREATE INDEX `idx_pos_tx_items_product_id` ON `pos_transaction_items` (`workspace_id`,`product_id`);--> statement-breakpoint
CREATE TABLE `pos_transactions` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`shift_id` text,
	`receipt_no` text NOT NULL,
	`cashier_id` text,
	`customer_id` text,
	`applied_promo_id` text,
	`order_type` text DEFAULT 'retail' NOT NULL,
	`fulfillment_status` text DEFAULT 'completed' NOT NULL,
	`payment_method` text NOT NULL,
	`subtotal_idr` integer NOT NULL,
	`discount_idr` integer DEFAULT 0 NOT NULL,
	`total_idr` integer NOT NULL,
	`amount_paid_idr` integer NOT NULL,
	`change_idr` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'completed' NOT NULL,
	`void_reason` text,
	`voided_by` text,
	`voided_at` integer,
	`entry_source` text DEFAULT 'pos_local' NOT NULL,
	`import_batch_id` text,
	`idempotency_key` text,
	`notes` text,
	`transacted_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`shift_id`) REFERENCES `pos_shifts`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`cashier_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`applied_promo_id`) REFERENCES `promos`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`voided_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`import_batch_id`) REFERENCES `data_imports`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_pos_tx_ws_idempotency_active` ON `pos_transactions` (`workspace_id`,`idempotency_key`) WHERE "pos_transactions"."deleted_at" IS NULL AND "pos_transactions"."idempotency_key" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_pos_tx_ws_receipt_active` ON `pos_transactions` (`workspace_id`,`receipt_no`) WHERE "pos_transactions"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_pos_tx_ws_status_transacted` ON `pos_transactions` (`workspace_id`,`status`,`transacted_at`) WHERE "pos_transactions"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_pos_tx_ws_fulfillment_transacted` ON `pos_transactions` (`workspace_id`,`fulfillment_status`,`transacted_at`) WHERE "pos_transactions"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `product_ingredients` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`product_id` text NOT NULL,
	`ingredient_id` text NOT NULL,
	`qty_required` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ingredient_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_product_ingredients_pair_active` ON `product_ingredients` (`workspace_id`,`product_id`,`ingredient_id`) WHERE "product_ingredients"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_product_ingredients_ingredient_active` ON `product_ingredients` (`workspace_id`,`ingredient_id`) WHERE "product_ingredients"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`sku` text,
	`name` text NOT NULL,
	`category` text DEFAULT 'Umum' NOT NULL,
	`item_type` text DEFAULT 'finished_good' NOT NULL,
	`unit` text DEFAULT 'pcs' NOT NULL,
	`requires_kitchen` integer DEFAULT false NOT NULL,
	`sell_price_idr` integer DEFAULT 0 NOT NULL,
	`cost_price_idr` integer DEFAULT 0 NOT NULL,
	`stock_qty` integer DEFAULT 0 NOT NULL,
	`min_stock_threshold` integer DEFAULT 0 NOT NULL,
	`max_stock_threshold` integer,
	`is_active` integer DEFAULT true NOT NULL,
	`catalog_version` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_products_ws_sku_active` ON `products` (`workspace_id`,`sku`) WHERE "products"."deleted_at" IS NULL AND "products"."sku" IS NOT NULL;--> statement-breakpoint
CREATE INDEX `idx_products_ws_active_stock` ON `products` (`workspace_id`,`is_active`,`stock_qty`) WHERE "products"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_products_ws_category_active` ON `products` (`workspace_id`,`category`,`name`) WHERE "products"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `promo_items` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`promo_id` text NOT NULL,
	`product_id` text NOT NULL,
	`required_qty` integer DEFAULT 1 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`promo_id`) REFERENCES `promos`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_promo_items_pair_active` ON `promo_items` (`workspace_id`,`promo_id`,`product_id`) WHERE "promo_items"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_promo_items_product_active` ON `promo_items` (`workspace_id`,`product_id`) WHERE "promo_items"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `promos` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`promo_type` text NOT NULL,
	`discount_value` integer NOT NULL,
	`min_purchase_idr` integer DEFAULT 0 NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`catalog_version` integer DEFAULT 1 NOT NULL,
	`source_proposal_id` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`source_proposal_id`) REFERENCES `ai_action_proposals`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_promos_ws_code_active` ON `promos` (`workspace_id`,`code`) WHERE "promos"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_promos_ws_active_window` ON `promos` (`workspace_id`,`is_active`,`starts_at`,`ends_at`) WHERE "promos"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `purchase_order_items` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`purchase_order_id` text NOT NULL,
	`product_id` text NOT NULL,
	`qty_ordered` integer NOT NULL,
	`unit_cost_idr` integer NOT NULL,
	`subtotal_idr` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`purchase_order_id`) REFERENCES `purchase_orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_po_items_po_id` ON `purchase_order_items` (`workspace_id`,`purchase_order_id`);--> statement-breakpoint
CREATE TABLE `purchase_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`po_number` text NOT NULL,
	`supplier_id` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`total_idr` integer DEFAULT 0 NOT NULL,
	`expected_at` integer,
	`received_at` integer,
	`source_proposal_id` text,
	`approved_by` text,
	`approved_at` integer,
	`notes` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`supplier_id`) REFERENCES `suppliers`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`source_proposal_id`) REFERENCES `ai_action_proposals`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`approved_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_purchase_orders_ws_no_active` ON `purchase_orders` (`workspace_id`,`po_number`) WHERE "purchase_orders"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_purchase_orders_ws_status_created` ON `purchase_orders` (`workspace_id`,`status`,`created_at`) WHERE "purchase_orders"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	`impersonated_by` text,
	`active_workspace_id` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`active_workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `idx_session_user_id` ON `session` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_session_expires_at` ON `session` (`expires_at`);--> statement-breakpoint
CREATE TABLE `stock_movements` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`product_id` text NOT NULL,
	`movement_type` text NOT NULL,
	`qty_delta` integer NOT NULL,
	`qty_after` integer NOT NULL,
	`reference_type` text,
	`reference_id` text,
	`actor_id` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`actor_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_stock_movements_ws_product_created` ON `stock_movements` (`workspace_id`,`product_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `suppliers` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`name` text NOT NULL,
	`contact_name` text,
	`phone` text,
	`email` text,
	`lead_time_days` integer DEFAULT 2 NOT NULL,
	`notes` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_suppliers_ws_name_active` ON `suppliers` (`workspace_id`,`name`) WHERE "suppliers"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `trash` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`display_name` text NOT NULL,
	`snapshot_json` text NOT NULL,
	`deleted_by` text,
	`deleted_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`purge_after` integer NOT NULL,
	`restored_at` integer,
	`restored_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`deleted_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`restored_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_trash_ws_deleted` ON `trash` (`workspace_id`,`deleted_at`);--> statement-breakpoint
CREATE INDEX `idx_trash_purge_pending` ON `trash` (`purge_after`) WHERE "trash"."restored_at" is null;--> statement-breakpoint
CREATE INDEX `idx_trash_entity_lookup` ON `trash` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`role` text DEFAULT 'owner' NOT NULL,
	`banned` integer DEFAULT false NOT NULL,
	`ban_reason` text,
	`ban_expires` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE INDEX `idx_user_role_active` ON `user` (`role`) WHERE "user"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_verification_identifier` ON `verification` (`identifier`);--> statement-breakpoint
CREATE TABLE `workspace_ai_policies` (
	`workspace_id` text PRIMARY KEY NOT NULL,
	`proactive_scan_enabled` integer DEFAULT true NOT NULL,
	`scan_interval_hours` integer DEFAULT 24 NOT NULL,
	`last_proactive_scan_at` integer,
	`next_scheduled_scan_at` integer,
	`last_data_mutated_at` integer,
	`kill_switch_active` integer DEFAULT false NOT NULL,
	`kill_switch_reason` text,
	`kill_switch_triggered_by` text,
	`kill_switch_triggered_at` integer,
	`max_po_amount_idr` integer DEFAULT 5000000 NOT NULL,
	`max_discount_percent` integer DEFAULT 30 NOT NULL,
	`manager_max_po_amount_idr` integer DEFAULT 1000000 NOT NULL,
	`manager_max_discount_percent` integer DEFAULT 15 NOT NULL,
	`updated_by` text,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`kill_switch_triggered_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`updated_by`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_ai_policies_due_scan` ON `workspace_ai_policies` (`proactive_scan_enabled`,`kill_switch_active`,`next_scheduled_scan_at`);--> statement-breakpoint
CREATE TABLE `workspace_members` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role` text NOT NULL,
	`extra_permissions_json` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_workspace_members_ws_user_active` ON `workspace_members` (`workspace_id`,`user_id`) WHERE "workspace_members"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_workspace_members_user_active` ON `workspace_members` (`user_id`,`is_active`) WHERE "workspace_members"."deleted_at" is null;--> statement-breakpoint
CREATE TABLE `workspaces` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`business_type` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`suspended_reason` text,
	`timezone` text DEFAULT 'Asia/Jakarta' NOT NULL,
	`currency` text DEFAULT 'IDR' NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_workspaces_slug_active` ON `workspaces` (`slug`) WHERE "workspaces"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_workspaces_owner_active` ON `workspaces` (`owner_id`,`created_at`) WHERE "workspaces"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX `idx_workspaces_status_active` ON `workspaces` (`status`,`business_type`) WHERE "workspaces"."deleted_at" is null;