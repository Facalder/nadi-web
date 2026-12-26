import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, timestampColumns } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const session = sqliteTable(
  'session',
  {
    ...primaryIdColumn(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    token: text('token').notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    impersonatedBy: text('impersonated_by'),
    lastActiveAt: integer('last_active_at', { mode: 'timestamp_ms' }),
    activeWorkspaceId: text('active_workspace_id').references(() => workspaces.id, {
      onDelete: 'set null'
    }),
    ...timestampColumns()
  },
  (t) => [
    index('idx_session_user_id').on(t.userId),
    index('idx_session_expires_at').on(t.expiresAt)
  ]
)
