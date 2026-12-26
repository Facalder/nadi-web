import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { CASHFLOW_CATEGORIES, CASHFLOW_ENTRY_SOURCES, CASHFLOW_ENTRY_TYPES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { aiActionProposals } from './ai-action-proposals'
import { dataImports } from './data-imports'
import { posShifts } from './pos-shifts'
import { purchaseOrders } from './purchase-orders'
import { user } from './user'
import { workspaces } from './workspaces'

export const cashflowEntries = sqliteTable(
  'cashflow_entries',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    entryType: text('entry_type', { enum: CASHFLOW_ENTRY_TYPES }).notNull().default('expense'),
    category: text('category', { enum: CASHFLOW_CATEGORIES }).notNull().default('uncategorized'),
    description: text('description').notNull(),
    amountIdr: integer('amount_idr').notNull(),
    occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull(),
    entrySource: text('entry_source', { enum: CASHFLOW_ENTRY_SOURCES }).notNull().default('manual'),
    shiftId: text('shift_id').references(() => posShifts.id, { onDelete: 'set null' }),
    purchaseOrderId: text('purchase_order_id').references(() => purchaseOrders.id, {
      onDelete: 'set null'
    }),
    importBatchId: text('import_batch_id').references(() => dataImports.id, {
      onDelete: 'set null'
    }),
    sourceProposalId: text('source_proposal_id').references(() => aiActionProposals.id, {
      onDelete: 'set null'
    }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_cashflow_ws_type_occurred_active')
      .on(t.workspaceId, t.entryType, t.occurredAt)
      .where(isNull(t.deletedAt)),
    index('idx_cashflow_ws_category_active')
      .on(t.workspaceId, t.category)
      .where(isNull(t.deletedAt)),
    index('idx_cashflow_ws_shift_active').on(t.workspaceId, t.shiftId).where(isNull(t.deletedAt)),
    uniqueIndex('uidx_cashflow_ws_po_active')
      .on(t.workspaceId, t.purchaseOrderId)
      .where(sql`${t.purchaseOrderId} IS NOT NULL AND ${t.deletedAt} IS NULL`)
  ]
)
