ALTER TABLE `workspace_ai_policies` ADD `scan_interval_minutes` integer;--> statement-breakpoint
UPDATE `workspace_ai_policies` SET `scan_interval_minutes` = `scan_interval_hours` * 60 WHERE `scan_interval_minutes` IS NULL;
