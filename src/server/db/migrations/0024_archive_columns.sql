ALTER TABLE `products` ADD COLUMN `archived_at` integer;
ALTER TABLE `products` ADD COLUMN `archived_by` text;
CREATE INDEX `idx_products_ws_archived` ON `products` (`workspace_id`, `archived_at`) WHERE `deleted_at` IS NULL;

ALTER TABLE `promos` ADD COLUMN `archived_at` integer;
ALTER TABLE `promos` ADD COLUMN `archived_by` text;
CREATE INDEX `idx_promos_ws_archived` ON `promos` (`workspace_id`, `archived_at`) WHERE `deleted_at` IS NULL;

ALTER TABLE `suppliers` ADD COLUMN `archived_at` integer;
ALTER TABLE `suppliers` ADD COLUMN `archived_by` text;
CREATE INDEX `idx_suppliers_ws_archived` ON `suppliers` (`workspace_id`, `archived_at`) WHERE `deleted_at` IS NULL;

ALTER TABLE `customers` ADD COLUMN `archived_at` integer;
ALTER TABLE `customers` ADD COLUMN `archived_by` text;
CREATE INDEX `idx_customers_ws_archived` ON `customers` (`workspace_id`, `archived_at`) WHERE `deleted_at` IS NULL;
