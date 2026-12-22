import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { workspaces } from './workspaces'

export const suppliers = sqliteTable(
  'suppliers',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    contactName: text('contact_name'),
    phone: text('phone'),
    email: text('email'),
    leadTimeDays: integer('lead_time_days').notNull().default(2),
    notes: text('notes'),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_suppliers_ws_name_active').on(t.workspaceId, t.name).where(isNull(t.deletedAt))
  ]
)
