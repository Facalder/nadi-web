CREATE TABLE IF NOT EXISTS `self_heal_executions` (
	`id` text PRIMARY KEY NOT NULL,
	`slot_key` text NOT NULL,
	`scope` text NOT NULL,
	`workspace_id` text REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
	`playbook_key` text NOT NULL,
	`trigger` text NOT NULL,
	`status` text DEFAULT 'running' NOT NULL,
	`affected_count` integer DEFAULT 0 NOT NULL,
	`before_json` text DEFAULT '{}' NOT NULL,
	`after_json` text DEFAULT '{}' NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`error_code` text,
	`started_at` integer NOT NULL,
	`completed_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `uq_self_heal_executions_slot` ON `self_heal_executions` (`slot_key`);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_self_heal_playbook_started` ON `self_heal_executions` (`playbook_key`, `scope`, `workspace_id`, `started_at`);
