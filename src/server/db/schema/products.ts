import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { PRODUCT_ITEM_TYPES, PRODUCT_UNITS } from '@/shared/enums'
import { archiveColumns, primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { workspaces } from './workspaces'

export const products = sqliteTable(
  'products',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    sku: text('sku'),
    name: text('name').notNull(),
    category: text('category').notNull().default('Umum'),
    imageUrl: text('image_url'),
    itemType: text('item_type', { enum: PRODUCT_ITEM_TYPES }).notNull().default('finished_good'),
    unit: text('unit', { enum: PRODUCT_UNITS }).notNull().default('pcs'),
    requiresKitchen: integer('requires_kitchen', { mode: 'boolean' }).notNull().default(false),
    sellPriceIdr: integer('sell_price_idr').notNull().default(0),
    costPriceIdr: integer('cost_price_idr').notNull().default(0),
    stockQty: integer('stock_qty').notNull().default(0),
    minStockThreshold: integer('min_stock_threshold').notNull().default(0),
    maxStockThreshold: integer('max_stock_threshold'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    catalogVersion: integer('catalog_version').notNull().default(1),
    ...timestampColumns(),
    ...archiveColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_products_ws_sku_active')
      .on(t.workspaceId, t.sku)
      .where(sql`${t.deletedAt} IS NULL AND ${t.sku} IS NOT NULL`),
    index('idx_products_ws_active_stock')
      .on(t.workspaceId, t.isActive, t.stockQty)
      .where(isNull(t.deletedAt)),
    index('idx_products_ws_category_active')
      .on(t.workspaceId, t.category, t.name)
      .where(isNull(t.deletedAt))
  ]
)
