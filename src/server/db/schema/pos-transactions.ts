import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import {
  POS_ENTRY_SOURCES,
  POS_FULFILLMENT_STATUSES,
  POS_ORDER_TYPES,
  POS_PAYMENT_METHODS,
  POS_TRANSACTION_STATUSES
} from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { customers } from './customers'
import { dataImports } from './data-imports'
import { posShifts } from './pos-shifts'
import { promos } from './promos'
import { user } from './user'
import { workspaces } from './workspaces'

export const posTransactions = sqliteTable(
  'pos_transactions',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    shiftId: text('shift_id').references(() => posShifts.id, { onDelete: 'set null' }),
    refundShiftId: text('refund_shift_id').references(() => posShifts.id, { onDelete: 'set null' }),
    receiptNo: text('receipt_no').notNull(),
    queueNumber: integer('queue_number'),
    businessDate: text('business_date'),
    cashierId: text('cashier_id').references(() => user.id, { onDelete: 'set null' }),
    customerId: text('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    customerNameSnapshot: text('customer_name_snapshot'),
    appliedPromoId: text('applied_promo_id').references(() => promos.id, { onDelete: 'set null' }),
    orderType: text('order_type', { enum: POS_ORDER_TYPES }).notNull().default('retail'),
    tableLabel: text('table_label'),
    fulfillmentStatus: text('fulfillment_status', { enum: POS_FULFILLMENT_STATUSES })
      .notNull()
      .default('completed'),
    paymentMethod: text('payment_method', { enum: POS_PAYMENT_METHODS }).notNull(),
    paymentReference: text('payment_reference'),
    subtotalIdr: integer('subtotal_idr').notNull(),
    discountIdr: integer('discount_idr').notNull().default(0),
    serviceIdr: integer('service_idr').notNull().default(0),
    taxIdr: integer('tax_idr').notNull().default(0),
    totalIdr: integer('total_idr').notNull(),
    amountPaidIdr: integer('amount_paid_idr').notNull(),
    changeIdr: integer('change_idr').notNull().default(0),
    status: text('status', { enum: POS_TRANSACTION_STATUSES }).notNull().default('completed'),
    voidReason: text('void_reason'),
    voidedBy: text('voided_by').references(() => user.id, { onDelete: 'set null' }),
    voidedAt: integer('voided_at', { mode: 'timestamp_ms' }),
    entrySource: text('entry_source', { enum: POS_ENTRY_SOURCES }).notNull().default('pos_local'),
    importBatchId: text('import_batch_id').references(() => dataImports.id, {
      onDelete: 'set null'
    }),
    idempotencyKey: text('idempotency_key'),
    notes: text('notes'),
    transactedAt: integer('transacted_at', { mode: 'timestamp_ms' }).notNull(),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_pos_tx_ws_idempotency_active')
      .on(t.workspaceId, t.idempotencyKey)
      .where(sql`${t.deletedAt} IS NULL AND ${t.idempotencyKey} IS NOT NULL`),
    uniqueIndex('uq_pos_tx_ws_receipt_active')
      .on(t.workspaceId, t.receiptNo)
      .where(isNull(t.deletedAt)),
    index('idx_pos_tx_ws_status_transacted')
      .on(t.workspaceId, t.status, t.transactedAt)
      .where(isNull(t.deletedAt)),
    index('idx_pos_tx_ws_fulfillment_transacted')
      .on(t.workspaceId, t.fulfillmentStatus, t.transactedAt)
      .where(isNull(t.deletedAt)),
    index('idx_pos_tx_ws_updated').on(t.workspaceId, t.updatedAt).where(isNull(t.deletedAt)),
    index('idx_pos_tx_ws_bdate_queue')
      .on(t.workspaceId, t.businessDate, t.queueNumber)
      .where(isNull(t.deletedAt)),
    index('idx_pos_tx_ws_refund_shift')
      .on(t.workspaceId, t.refundShiftId)
      .where(sql`${t.refundShiftId} IS NOT NULL AND ${t.deletedAt} IS NULL`)
  ]
)
