ALTER TABLE `workspaces` ADD `business_type_label` text;--> statement-breakpoint
UPDATE `workspaces` SET `business_type` = 'culinary' WHERE `business_type` IN ('fashion', 'retail');