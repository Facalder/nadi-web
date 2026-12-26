import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { POS_SHIFT_STATUSES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const posShifts = sqliteTable(
  'pos_shifts',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    openedBy: text('opened_by').references(() => user.id, { onDelete: 'set null' }),
    closedBy: text('closed_by').references(() => user.id, { onDelete: 'set null' }),
    status: text('status', { enum: POS_SHIFT_STATUSES }).notNull().default('open'),
    openingCashIdr: integer('opening_cash_idr').notNull().default(0),
    expectedCashIdr: integer('expected_cash_idr'),
    actualCashIdr: integer('actual_cash_idr'),
    varianceIdr: integer('variance_idr'),
    notes: text('notes'),
    openedAt: integer('opened_at', { mode: 'timestamp_ms' }).notNull(),
    closedAt: integer('closed_at', { mode: 'timestamp_ms' }),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_pos_shifts_ws_status_opened')
      .on(t.workspaceId, t.status, t.openedAt)
      .where(isNull(t.deletedAt)),
    uniqueIndex('uq_pos_shifts_ws_cashier_open')
      .on(t.workspaceId, t.openedBy)
      .where(sql`${t.status} = 'open' AND ${t.deletedAt} IS NULL`)
  ]
)
