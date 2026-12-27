import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { nowMsDefault } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const workspaceAiPolicies = sqliteTable(
  'workspace_ai_policies',
  {
    workspaceId: text('workspace_id')
      .primaryKey()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    proactiveScanEnabled: integer('proactive_scan_enabled', { mode: 'boolean' })
      .notNull()
      .default(true),
    scanIntervalHours: integer('scan_interval_hours').notNull().default(24),
    scanIntervalMinutes: integer('scan_interval_minutes'),
    lastProactiveScanAt: integer('last_proactive_scan_at', { mode: 'timestamp_ms' }),
    nextScheduledScanAt: integer('next_scheduled_scan_at', { mode: 'timestamp_ms' }),
    lastDataMutatedAt: integer('last_data_mutated_at', { mode: 'timestamp_ms' }),
    killSwitchActive: integer('kill_switch_active', { mode: 'boolean' }).notNull().default(false),
    killSwitchReason: text('kill_switch_reason'),
    killSwitchTriggeredBy: text('kill_switch_triggered_by').references(() => user.id, {
      onDelete: 'set null'
    }),
    killSwitchTriggeredAt: integer('kill_switch_triggered_at', { mode: 'timestamp_ms' }),
    maxPoAmountIdr: integer('max_po_amount_idr').notNull().default(5000000),
    maxDiscountPercent: integer('max_discount_percent').notNull().default(30),
    managerMaxPoAmountIdr: integer('manager_max_po_amount_idr').notNull().default(1000000),
    managerMaxDiscountPercent: integer('manager_max_discount_percent').notNull().default(15),
    autoRestockEnabled: integer('auto_restock_enabled', { mode: 'boolean' })
      .notNull()
      .default(false),
    autoRestockMaxOrderIdr: integer('auto_restock_max_order_idr').notNull().default(500000),
    autoRestockDailyMaxIdr: integer('auto_restock_daily_max_idr').notNull().default(1500000),
    learningResetAt: integer('learning_reset_at', { mode: 'timestamp_ms' }),
    updatedBy: text('updated_by').references(() => user.id, { onDelete: 'set null' }),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    index('idx_ai_policies_due_scan').on(
      t.proactiveScanEnabled,
      t.killSwitchActive,
      t.nextScheduledScanAt
    )
  ]
)
