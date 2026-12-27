import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { STOCK_MOVEMENT_TYPES } from '@/shared/enums'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { products } from './products'
import { user } from './user'
import { workspaces } from './workspaces'

export const stockMovements = sqliteTable(
  'stock_movements',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    movementType: text('movement_type', { enum: STOCK_MOVEMENT_TYPES }).notNull(),
    qtyDelta: integer('qty_delta').notNull(),
    qtyAfter: integer('qty_after').notNull(),
    referenceType: text('reference_type'),
    referenceId: text('reference_id'),
    note: text('note'),
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    index('idx_stock_movements_ws_product_created').on(t.workspaceId, t.productId, t.createdAt)
  ]
)
