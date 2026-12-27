import 'server-only'
import { isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { PROMO_TYPES } from '@/shared/enums'
import { archiveColumns, primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { aiActionProposals } from './ai-action-proposals'
import { workspaces } from './workspaces'

export const promos = sqliteTable(
  'promos',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    promoType: text('promo_type', { enum: PROMO_TYPES }).notNull(),
    discountValue: integer('discount_value').notNull(),
    minPurchaseIdr: integer('min_purchase_idr').notNull().default(0),
    startsAt: integer('starts_at', { mode: 'timestamp_ms' }).notNull(),
    endsAt: integer('ends_at', { mode: 'timestamp_ms' }).notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    catalogVersion: integer('catalog_version').notNull().default(1),
    sourceProposalId: text('source_proposal_id').references(() => aiActionProposals.id, {
      onDelete: 'set null'
    }),
    ...timestampColumns(),
    ...archiveColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    uniqueIndex('uq_promos_ws_code_active').on(t.workspaceId, t.code).where(isNull(t.deletedAt)),
    index('idx_promos_ws_active_window')
      .on(t.workspaceId, t.isActive, t.startsAt, t.endsAt)
      .where(isNull(t.deletedAt))
  ]
)
