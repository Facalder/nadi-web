import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { products } from './products'
import { workspaces } from './workspaces'

export const productIngredients = sqliteTable(
  'product_ingredients',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    ingredientId: text('ingredient_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    qtyRequired: integer('qty_required').notNull(),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_product_ingredients_pair_active')
      .on(t.workspaceId, t.productId, t.ingredientId)
      .where(isNull(t.deletedAt)),
    index('idx_product_ingredients_ingredient_active')
      .on(t.workspaceId, t.ingredientId)
      .where(isNull(t.deletedAt))
  ]
)
