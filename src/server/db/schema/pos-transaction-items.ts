import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import type { MenuOptionSnapshot } from '@/shared/menu-options'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { posTransactions } from './pos-transactions'
import { products } from './products'
import { workspaces } from './workspaces'

export const posTransactionItems = sqliteTable(
  'pos_transaction_items',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    transactionId: text('transaction_id')
      .notNull()
      .references(() => posTransactions.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productNameSnapshot: text('product_name_snapshot').notNull(),
    qty: integer('qty').notNull(),
    unitPriceIdr: integer('unit_price_idr').notNull(),
    unitCostIdr: integer('unit_cost_idr').notNull(),
    discountIdr: integer('discount_idr').notNull().default(0),
    lineTotalIdr: integer('line_total_idr').notNull(),
    optionsJson: text('options_json', { mode: 'json' }).$type<MenuOptionSnapshot[]>(),
    note: text('note'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    index('idx_pos_tx_items_tx_id').on(t.workspaceId, t.transactionId),
    index('idx_pos_tx_items_product_id').on(t.workspaceId, t.productId)
  ]
)
