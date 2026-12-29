import 'server-only'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import {
  HEALING_PLAYBOOK_KEYS,
  HEALING_SCOPES,
  HEALING_STATUSES,
  HEALING_TRIGGERS
} from '@/shared/healing-schemas'
import { workspaces } from './workspaces'

export const selfHealExecutions = sqliteTable(
  'self_heal_executions',
  {
    id: text('id').primaryKey(),
    slotKey: text('slot_key').notNull(),
    scope: text('scope', { enum: HEALING_SCOPES }).notNull(),
    workspaceId: text('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
    playbookKey: text('playbook_key', { enum: HEALING_PLAYBOOK_KEYS }).notNull(),
    trigger: text('trigger', { enum: HEALING_TRIGGERS }).notNull(),
    status: text('status', { enum: HEALING_STATUSES }).notNull().default('running'),
    affectedCount: integer('affected_count').notNull().default(0),
    beforeJson: text('before_json').notNull().default('{}'),
    afterJson: text('after_json').notNull().default('{}'),
    summary: text('summary').notNull().default(''),
    errorCode: text('error_code'),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' })
  },
  (table) => [
    uniqueIndex('uq_self_heal_executions_slot').on(table.slotKey),
    index('idx_self_heal_playbook_started').on(
      table.playbookKey,
      table.scope,
      table.workspaceId,
      table.startedAt
    )
  ]
)
