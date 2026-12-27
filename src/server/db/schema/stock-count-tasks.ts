import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, timestampColumns } from '../columns'
import { aiActionProposals } from './ai-action-proposals'
import { products } from './products'
import { user } from './user'
import { workspaces } from './workspaces'

export const STOCK_COUNT_TASK_STATUSES = ['pending', 'submitted', 'resolved'] as const
export type StockCountTaskStatus = (typeof STOCK_COUNT_TASK_STATUSES)[number]

export const stockCountTasks = sqliteTable(
  'stock_count_tasks',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    expectedQty: integer('expected_qty').notNull(),
    countedQty: integer('counted_qty'),
    status: text('status', { enum: STOCK_COUNT_TASK_STATUSES }).notNull().default('pending'),
    reason: text('reason').notNull(),
    proposalId: text('proposal_id').references(() => aiActionProposals.id, {
      onDelete: 'set null'
    }),
    submittedBy: text('submitted_by').references(() => user.id, { onDelete: 'set null' }),
    submittedAt: integer('submitted_at', { mode: 'timestamp_ms' }),
    ...timestampColumns()
  },
  (t) => [index('idx_stock_count_tasks_ws_status').on(t.workspaceId, t.status, t.createdAt)]
)
