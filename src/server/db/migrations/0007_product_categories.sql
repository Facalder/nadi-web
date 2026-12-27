CREATE TABLE `product_categories` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`name` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5) * 86400000 as integer)) NOT NULL,
	`deleted_at` integer,
	`deleted_by` text,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_product_categories_ws_name_active` ON `product_categories` (`workspace_id`,`name` COLLATE NOCASE) WHERE "product_categories"."deleted_at" is null;
--> statement-breakpoint
CREATE INDEX `idx_product_categories_ws_sort_active` ON `product_categories` (`workspace_id`,`sort_order`,`name`) WHERE "product_categories"."deleted_at" is null;
--> statement-breakpoint
UPDATE `products` SET `category` = CASE WHEN lower(trim(`category`)) IN ('', 'umum') THEN 'Umum' ELSE trim(`category`) END
WHERE `category` <> trim(`category`) OR lower(trim(`category`)) IN ('', 'umum');
--> statement-breakpoint
INSERT INTO `product_categories` (`id`, `workspace_id`, `name`, `sort_order`)
SELECT
	lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))), 2) || '-' || substr('89ab', 1 + (abs(random()) % 4), 1) || substr(lower(hex(randomblob(2))), 2) || '-' || lower(hex(randomblob(6))),
	`workspace_id`,
	`category`,
	row_number() OVER (PARTITION BY `workspace_id` ORDER BY `category`) - 1
FROM (
	SELECT
		`workspace_id`,
		`category`,
		row_number() OVER (PARTITION BY `workspace_id`, lower(`category`) ORDER BY count(*) DESC, `category`) AS `variant_rank`
	FROM `products`
	GROUP BY `workspace_id`, `category`
)
WHERE `variant_rank` = 1;
--> statement-breakpoint
UPDATE `products` SET `category` = (
	SELECT `c`.`name` FROM `product_categories` `c`
	WHERE `c`.`workspace_id` = `products`.`workspace_id` AND lower(`c`.`name`) = lower(`products`.`category`)
);
