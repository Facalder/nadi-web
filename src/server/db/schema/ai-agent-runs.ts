import 'server-only'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { AI_AGENT_RUN_STATUSES, AI_AGENT_TRIGGER_TYPES } from '@/shared/enums'
import { nowMsDefault, primaryIdColumn } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const aiAgentRuns = sqliteTable(
  'ai_agent_runs',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    triggerType: text('trigger_type', { enum: AI_AGENT_TRIGGER_TYPES }).notNull(),
    triggeredBy: text('triggered_by').references(() => user.id, { onDelete: 'set null' }),
    status: text('status', { enum: AI_AGENT_RUN_STATUSES }).notNull(),
    modelId: text('model_id'),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    maskedContextDigest: text('masked_context_digest'),
    errorCode: text('error_code'),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    index('idx_ai_agent_runs_ws_created').on(t.workspaceId, t.createdAt),
    index('idx_ai_agent_runs_created').on(t.createdAt, t.status)
  ]
)
