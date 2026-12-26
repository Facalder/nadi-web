ALTER TABLE `customers` ADD `do_not_contact` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace_ai_policies` ADD `auto_restock_enabled` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace_ai_policies` ADD `auto_restock_max_order_idr` integer DEFAULT 500000 NOT NULL;--> statement-breakpoint
ALTER TABLE `workspace_ai_policies` ADD `auto_restock_daily_max_idr` integer DEFAULT 1500000 NOT NULL;--> statement-breakpoint
UPDATE `ai_action_proposals` SET `status` = 'dismissed', `decision_note` = 'Ditutup saat saran ringan digabung ke Perlu Keputusan' WHERE `status` = 'draft';
