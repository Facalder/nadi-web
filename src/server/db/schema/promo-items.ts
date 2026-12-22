import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { products } from './products'
import { promos } from './promos'
import { workspaces } from './workspaces'

export const promoItems = sqliteTable(
  'promo_items',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    promoId: text('promo_id')
      .notNull()
      .references(() => promos.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    requiredQty: integer('required_qty').notNull().default(1),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_promo_items_pair_active')
      .on(t.workspaceId, t.promoId, t.productId)
      .where(isNull(t.deletedAt)),
    index('idx_promo_items_product_active')
      .on(t.workspaceId, t.productId)
      .where(isNull(t.deletedAt))
  ]
)
