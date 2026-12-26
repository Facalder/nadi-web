import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { products } from './products'
import { suppliers } from './suppliers'
import { workspaces } from './workspaces'

export const supplierPrices = sqliteTable(
  'supplier_prices',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    supplierId: text('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    unitPriceIdr: integer('unit_price_idr').notNull(),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_supplier_prices_ws_product')
      .on(t.workspaceId, t.productId, t.createdAt)
      .where(isNull(t.deletedAt))
  ]
)
