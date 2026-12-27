import 'server-only'
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { nowMsDefault } from '../columns'
import { notifications } from './notifications'
import { user } from './user'

export const notificationReads = sqliteTable(
  'notification_reads',
  {
    notificationId: text('notification_id')
      .notNull()
      .references(() => notifications.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    readAt: integer('read_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    primaryKey({ columns: [t.notificationId, t.userId] }),
    index('idx_notification_reads_user').on(t.userId, t.notificationId)
  ]
)
