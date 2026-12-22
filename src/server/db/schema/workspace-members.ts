import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { nowMsDefault, primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { user } from './user'
import { workspaceRoles } from './workspace-roles'
import { workspaces } from './workspaces'

export const workspaceMembers = sqliteTable(
  'workspace_members',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    roleId: text('role_id')
      .notNull()
      .references(() => workspaceRoles.id, { onDelete: 'restrict' }),
    employeeCode: text('employee_code'),
    jobTitle: text('job_title'),
    extraPermissionsJson: text('extra_permissions_json'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    addedBy: text('added_by').references(() => user.id, { onDelete: 'set null' }),
    joinedAt: integer('joined_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_workspace_members_ws_user_active')
      .on(t.workspaceId, t.userId)
      .where(isNull(t.deletedAt)),
    uniqueIndex('uq_workspace_members_ws_emp_code_active')
      .on(t.workspaceId, t.employeeCode)
      .where(sql`${t.deletedAt} IS NULL AND ${t.employeeCode} IS NOT NULL`),
    index('idx_workspace_members_user_active').on(t.userId, t.isActive).where(isNull(t.deletedAt)),
    index('idx_workspace_members_ws_active_created')
      .on(t.workspaceId, t.isActive, t.createdAt)
      .where(isNull(t.deletedAt)),
    index('idx_workspace_members_ws_role_active')
      .on(t.workspaceId, t.roleId)
      .where(isNull(t.deletedAt))
  ]
)
