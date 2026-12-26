UPDATE `pos_shifts`
SET `status` = 'closed',
  `closed_at` = COALESCE(`closed_at`, `updated_at`),
  `notes` = COALESCE(`notes`, 'Ditutup otomatis karena shift ganda')
WHERE `status` = 'open'
  AND `deleted_at` IS NULL
  AND `opened_by` IS NOT NULL
  AND `id` NOT IN (
    SELECT `id` FROM (
      SELECT `id`, ROW_NUMBER() OVER (PARTITION BY `workspace_id`, `opened_by` ORDER BY `opened_at` DESC, `id` DESC) AS rn
      FROM `pos_shifts`
      WHERE `status` = 'open' AND `deleted_at` IS NULL AND `opened_by` IS NOT NULL
    ) WHERE rn = 1
  );--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS `uq_pos_shifts_ws_cashier_open` ON `pos_shifts` (`workspace_id`,`opened_by`) WHERE `status` = 'open' AND `deleted_at` IS NULL;
