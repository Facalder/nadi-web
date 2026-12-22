import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, timestampColumns } from '../columns'

export const verification = sqliteTable(
  'verification',
  {
    ...primaryIdColumn(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    ...timestampColumns()
  },
  (t) => [index('idx_verification_identifier').on(t.identifier)]
)
