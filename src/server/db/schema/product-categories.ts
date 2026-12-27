import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { PRODUCT_ITEM_TYPES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { workspaces } from './workspaces'

export const productCategories = sqliteTable(
  'product_categories',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    itemType: text('item_type', { enum: PRODUCT_ITEM_TYPES }).notNull().default('finished_good'),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_product_categories_ws_name_active')
      .on(t.workspaceId, sql`${t.name} COLLATE NOCASE`)
      .where(isNull(t.deletedAt)),
    index('idx_product_categories_ws_sort_active')
      .on(t.workspaceId, t.sortOrder, t.name)
      .where(isNull(t.deletedAt)),
    index('idx_product_categories_ws_type_sort_active')
      .on(t.workspaceId, t.itemType, t.sortOrder, t.name)
      .where(isNull(t.deletedAt))
  ]
)
