import 'server-only'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { products } from './products'
import { workspaces } from './workspaces'

export const dailySalesRollups = sqliteTable(
  'daily_sales_rollups',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    businessDate: text('business_date').notNull(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    unitsSold: integer('units_sold').notNull().default(0),
    grossRevenueIdr: integer('gross_revenue_idr').notNull().default(0),
    discountIdr: integer('discount_idr').notNull().default(0),
    netRevenueIdr: integer('net_revenue_idr').notNull().default(0),
    cogsIdr: integer('cogs_idr').notNull().default(0),
    txCount: integer('tx_count').notNull().default(0),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    uniqueIndex('uq_daily_rollups_ws_date_product').on(t.workspaceId, t.businessDate, t.productId),
    index('idx_daily_rollups_ws_date').on(t.workspaceId, t.businessDate),
    index('idx_daily_rollups_date_ws').on(t.businessDate, t.workspaceId)
  ]
)
