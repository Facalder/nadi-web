import 'server-only'
import { sql } from 'drizzle-orm'
import { integer, text } from 'drizzle-orm/sqlite-core'

export const nowMsDefault = sql`(cast((julianday('now') - 2440587.5) * 86400000 as integer))`

export function primaryIdColumn() {
  return {
    id: text('id')
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID())
  }
}

export function timestampColumns() {
  return {
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  }
}

export function softDeleteColumns() {
  return {
    deletedAt: integer('deleted_at', { mode: 'timestamp_ms' }),
    deletedBy: text('deleted_by')
  }
}

export function archiveColumns() {
  return {
    archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
    archivedBy: text('archived_by')
  }
}
