import 'server-only'
import { isNull, sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { CUSTOMER_SEGMENTS } from '@/shared/enums'
import { archiveColumns, primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { workspaces } from './workspaces'

export const customers = sqliteTable(
  'customers',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    maskCode: text('mask_code').notNull(),
    fullName: text('full_name').notNull(),
    phone: text('phone'),
    email: text('email'),
    address: text('address'),
    segmentTag: text('segment_tag', { enum: CUSTOMER_SEGMENTS }).notNull().default('new'),
    totalOrdersCount: integer('total_orders_count').notNull().default(0),
    totalSpentIdr: integer('total_spent_idr').notNull().default(0),
    lastTransactionAt: integer('last_transaction_at', { mode: 'timestamp_ms' }),
    doNotContact: integer('do_not_contact', { mode: 'boolean' }).notNull().default(false),
    ...timestampColumns(),
    ...archiveColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_customers_ws_mask_active')
      .on(t.workspaceId, t.maskCode)
      .where(isNull(t.deletedAt)),
    uniqueIndex('uq_customers_ws_phone_active')
      .on(t.workspaceId, t.phone)
      .where(sql`${t.deletedAt} IS NULL AND ${t.phone} IS NOT NULL`),
    index('idx_customers_ws_segment_active')
      .on(t.workspaceId, t.segmentTag, t.lastTransactionAt)
      .where(isNull(t.deletedAt))
  ]
)
