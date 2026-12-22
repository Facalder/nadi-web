import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { AUDIT_EVENT_CATEGORIES } from '@/shared/enums'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id').references(() => workspaces.id, { onDelete: 'set null' }),
    requestId: text('request_id'),
    eventCategory: text('event_category', { enum: AUDIT_EVENT_CATEGORIES }).notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    actorId: text('actor_id').references(() => user.id, { onDelete: 'set null' }),
    actorRole: text('actor_role'),
    maskedDataRefsJson: text('masked_data_refs_json'),
    initialDraftJson: text('initial_draft_json'),
    humanDiffJson: text('human_diff_json'),
    executionStatus: text('execution_status').notNull(),
    occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    index('idx_audit_logs_occurred').on(t.occurredAt),
    index('idx_audit_logs_ws_occurred').on(t.workspaceId, t.occurredAt),
    index('idx_audit_logs_ws_cat_occurred').on(t.workspaceId, t.eventCategory, t.occurredAt)
  ]
)
