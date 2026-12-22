import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { WORKSPACE_ROLES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const workspaceRoles = sqliteTable(
  'workspace_roles',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    systemKey: text('system_key', { enum: WORKSPACE_ROLES }),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
    permissionsJson: text('permissions_json').notNull().default('[]'),
    maxPoAmountIdr: integer('max_po_amount_idr'),
    maxDiscountPercent: integer('max_discount_percent'),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    check(
      'chk_workspace_roles_max_po',
      sql`${t.maxPoAmountIdr} IS NULL OR ${t.maxPoAmountIdr} >= 0`
    ),
    check(
      'chk_workspace_roles_max_discount',
      sql`${t.maxDiscountPercent} IS NULL OR (${t.maxDiscountPercent} >= 0 AND ${t.maxDiscountPercent} <= 100)`
    ),
    uniqueIndex('uq_workspace_roles_ws_slug_active')
      .on(t.workspaceId, t.slug)
      .where(isNull(t.deletedAt)),
    uniqueIndex('uq_workspace_roles_ws_system_key_active')
      .on(t.workspaceId, t.systemKey)
      .where(sql`${t.deletedAt} IS NULL AND ${t.systemKey} IS NOT NULL`),
    index('idx_workspace_roles_ws_active_created')
      .on(t.workspaceId, t.isSystem, t.createdAt)
      .where(isNull(t.deletedAt))
  ]
)
