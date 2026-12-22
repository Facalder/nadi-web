import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { products } from './products'
import { purchaseOrders } from './purchase-orders'
import { workspaces } from './workspaces'

export const purchaseOrderItems = sqliteTable(
  'purchase_order_items',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    purchaseOrderId: text('purchase_order_id')
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    qtyOrdered: integer('qty_ordered').notNull(),
    unitCostIdr: integer('unit_cost_idr').notNull(),
    subtotalIdr: integer('subtotal_idr').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [index('idx_po_items_po_id').on(t.workspaceId, t.purchaseOrderId)]
)
