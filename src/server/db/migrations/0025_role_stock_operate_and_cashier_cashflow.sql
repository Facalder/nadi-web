UPDATE workspace_roles
SET permissions_json = json_insert(permissions_json, '$[#]', 'stock:operate')
WHERE system_key IN ('owner', 'manager', 'staff')
  AND deleted_at IS NULL
  AND instr(permissions_json, '"stock:operate"') = 0
  AND instr(permissions_json, '"*"') = 0;

UPDATE workspace_roles
SET permissions_json = COALESCE(
  (
    SELECT json_group_array(value)
    FROM json_each(workspace_roles.permissions_json)
    WHERE value <> 'cashflow:read'
  ),
  '[]'
)
WHERE system_key = 'cashier'
  AND deleted_at IS NULL
  AND instr(permissions_json, '"cashflow:read"') > 0;
