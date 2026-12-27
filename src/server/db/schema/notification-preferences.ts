import 'server-only'
import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { nowMsDefault } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const notificationPreferences = sqliteTable(
  'notification_preferences',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    mutedCategoriesJson: text('muted_categories_json').notNull().default('[]'),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [primaryKey({ columns: [t.userId, t.workspaceId] })]
)
