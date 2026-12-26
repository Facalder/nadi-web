import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { products } from './products'
import { workspaces } from './workspaces'

export const menuOptionGroups = sqliteTable(
  'menu_option_groups',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    minSelect: integer('min_select').notNull().default(0),
    maxSelect: integer('max_select').notNull().default(1),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_menu_option_groups_ws_name_active')
      .on(t.workspaceId, t.name)
      .where(isNull(t.deletedAt))
  ]
)

export const menuOptions = sqliteTable(
  'menu_options',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    groupId: text('group_id')
      .notNull()
      .references(() => menuOptionGroups.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    priceDeltaIdr: integer('price_delta_idr').notNull().default(0),
    ingredientId: text('ingredient_id').references(() => products.id, { onDelete: 'set null' }),
    ingredientQty: integer('ingredient_qty'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_menu_options_ws_group_active')
      .on(t.workspaceId, t.groupId, t.sortOrder)
      .where(isNull(t.deletedAt)),
    index('idx_menu_options_ws_ingredient_active')
      .on(t.workspaceId, t.ingredientId)
      .where(isNull(t.deletedAt))
  ]
)

export const productOptionGroups = sqliteTable(
  'product_option_groups',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    groupId: text('group_id')
      .notNull()
      .references(() => menuOptionGroups.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(0),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_product_option_groups_pair_active')
      .on(t.workspaceId, t.productId, t.groupId)
      .where(isNull(t.deletedAt)),
    index('idx_product_option_groups_ws_group_active')
      .on(t.workspaceId, t.groupId)
      .where(isNull(t.deletedAt))
  ]
)
