import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { BUSINESS_TYPES, WORKSPACE_STATUSES } from '@/shared/enums'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { user } from './user'

export const workspaces = sqliteTable(
  'workspaces',
  {
    ...primaryIdColumn(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    businessType: text('business_type', { enum: BUSINESS_TYPES }).notNull(),
    businessTypeLabel: text('business_type_label'),
    status: text('status', { enum: WORKSPACE_STATUSES }).notNull().default('active'),
    suspendedReason: text('suspended_reason'),
    timezone: text('timezone').notNull().default('Asia/Jakarta'),
    latitude: real('latitude'),
    longitude: real('longitude'),
    currency: text('currency').notNull().default('IDR'),
    logoUrl: text('logo_url'),
    address: text('address'),
    phone: text('phone'),
    receiptFooter: text('receipt_footer'),
    taxRateBps: integer('tax_rate_bps').notNull().default(0),
    serviceRateBps: integer('service_rate_bps').notNull().default(0),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_workspaces_slug_active').on(t.slug).where(isNull(t.deletedAt)),
    index('idx_workspaces_owner_active').on(t.ownerId, t.createdAt).where(isNull(t.deletedAt)),
    index('idx_workspaces_status_active').on(t.status, t.businessType).where(isNull(t.deletedAt))
  ]
)
