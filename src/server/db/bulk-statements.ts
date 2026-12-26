import 'server-only'
import { getTableColumns, sql, type SQL } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { SQLiteColumn, SQLiteTable } from 'drizzle-orm/sqlite-core'
import type { AppDatabase } from './client'

const D1_MAX_BOUND_PARAMS = 100

export function buildInsertStatements<T extends SQLiteTable>(
  db: AppDatabase,
  table: T,
  rows: Array<T['$inferInsert']>
): BatchItem<'sqlite'>[] {
  const size = Math.floor(D1_MAX_BOUND_PARAMS / Object.keys(getTableColumns(table)).length)
  const stmts: BatchItem<'sqlite'>[] = []
  for (let start = 0; start < rows.length; start += size) {
    stmts.push(db.insert(table).values(rows.slice(start, start + size)))
  }
  return stmts
}

export function inIds(column: SQLiteColumn, ids: readonly string[]): SQL {
  return sql`${column} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`
}
