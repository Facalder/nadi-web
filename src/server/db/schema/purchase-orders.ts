import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { PURCHASE_ORDER_STATUSES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { aiActionProposals } from './ai-action-proposals'
import { suppliers } from './suppliers'
import { user } from './user'
import { workspaces } from './workspaces'

export const purchaseOrders = sqliteTable(
  'purchase_orders',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    poNumber: text('po_number').notNull(),
    supplierId: text('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    status: text('status', { enum: PURCHASE_ORDER_STATUSES }).notNull().default('draft'),
    totalIdr: integer('total_idr').notNull().default(0),
    expectedAt: integer('expected_at', { mode: 'timestamp_ms' }),
    receivedAt: integer('received_at', { mode: 'timestamp_ms' }),
    sourceProposalId: text('source_proposal_id').references(() => aiActionProposals.id, {
      onDelete: 'set null'
    }),
    approvedBy: text('approved_by').references(() => user.id, { onDelete: 'set null' }),
    approvedAt: integer('approved_at', { mode: 'timestamp_ms' }),
    notes: text('notes'),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_purchase_orders_ws_no_active')
      .on(t.workspaceId, t.poNumber)
      .where(isNull(t.deletedAt)),
    index('idx_purchase_orders_ws_status_created')
      .on(t.workspaceId, t.status, t.createdAt)
      .where(isNull(t.deletedAt))
  ]
)
