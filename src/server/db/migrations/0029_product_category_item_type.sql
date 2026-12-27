ALTER TABLE `product_categories` ADD COLUMN `item_type` text DEFAULT 'finished_good' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `idx_product_categories_ws_type_sort_active` ON `product_categories` (`workspace_id`, `item_type`, `sort_order`, `name`) WHERE `deleted_at` IS NULL;
--> statement-breakpoint
UPDATE `product_categories`
SET `item_type` = 'raw_material'
WHERE `deleted_at` IS NULL
  AND lower(`name`) <> 'umum'
  AND NOT EXISTS (
    SELECT 1 FROM `products` `p`
    WHERE `p`.`workspace_id` = `product_categories`.`workspace_id`
      AND `p`.`category` = `product_categories`.`name`
      AND `p`.`item_type` = 'finished_good'
      AND `p`.`deleted_at` IS NULL
  )
  AND (
    lower(`name`) = 'bahan baku'
    OR EXISTS (
      SELECT 1 FROM `products` `p`
      WHERE `p`.`workspace_id` = `product_categories`.`workspace_id`
        AND `p`.`category` = `product_categories`.`name`
        AND `p`.`item_type` = 'raw_material'
        AND `p`.`deleted_at` IS NULL
    )
  );
