import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const notifications = sqliteTable(
  'notifications',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    recipientUserId: text('recipient_user_id').references(() => user.id, { onDelete: 'cascade' }),
    permissionScope: text('permission_scope'),
    category: text('category').notNull(),
    severity: text('severity').notNull().default('info'),
    title: text('title').notNull(),
    body: text('body').notNull(),
    actionUrl: text('action_url'),
    entityType: text('entity_type'),
    entityId: text('entity_id'),
    readAt: integer('read_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    index('idx_notifications_ws_created').on(t.workspaceId, t.createdAt),
    index('idx_notifications_ws_unread')
      .on(t.workspaceId, t.recipientUserId, t.createdAt)
      .where(isNull(t.readAt))
  ]
)
