UPDATE workspace_roles
SET slug = CASE system_key
  WHEN 'owner' THEN 'pemilik'
  WHEN 'manager' THEN 'manajer'
  WHEN 'cashier' THEN 'kasir'
  WHEN 'staff' THEN 'staf'
  ELSE slug
END
WHERE system_key IN ('owner', 'manager', 'cashier', 'staff')
  AND slug = system_key
  AND NOT EXISTS (
    SELECT 1 FROM workspace_roles AS conflict
    WHERE conflict.workspace_id = workspace_roles.workspace_id
      AND conflict.id <> workspace_roles.id
      AND conflict.slug = CASE workspace_roles.system_key
        WHEN 'owner' THEN 'pemilik'
        WHEN 'manager' THEN 'manajer'
        WHEN 'cashier' THEN 'kasir'
        WHEN 'staff' THEN 'staf'
        ELSE workspace_roles.slug
      END
  );
