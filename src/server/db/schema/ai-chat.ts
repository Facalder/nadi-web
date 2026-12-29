import 'server-only'
import { isNotNull, isNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { primaryIdColumn, softDeleteColumns, timestampColumns } from '../columns'
import { aiActionProposals } from './ai-action-proposals'
import { user } from './user'
import { workspaces } from './workspaces'

export const CHAT_MESSAGE_ROLES = ['user', 'assistant'] as const
export type ChatMessageRole = (typeof CHAT_MESSAGE_ROLES)[number]

export const CHAT_MESSAGE_STATUSES = ['processing', 'complete', 'failed'] as const
export type ChatMessageStatus = (typeof CHAT_MESSAGE_STATUSES)[number]

export const CHAT_WORKFLOW_TRIGGERS = [
  'daily_morning',
  'daily_evening',
  'weekly_friday',
  'low_stock',
  'custom_schedule',
  'interval',
  'shift_closed',
  'expense_spike',
  'sales_below_target'
] as const
export type ChatWorkflowTrigger = (typeof CHAT_WORKFLOW_TRIGGERS)[number]

export const CHAT_WORKFLOW_ACTIONS = [
  'stock_check',
  'sales_recap',
  'promo_suggest',
  'restock_draft',
  'cashflow_recap',
  'dormant_customer_nudge',
  'custom_prompt',
  'open_shift',
  'close_shift'
] as const
export type ChatWorkflowAction = (typeof CHAT_WORKFLOW_ACTIONS)[number]

export const aiWorkflows = sqliteTable(
  'ai_workflows',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    createdBy: text('created_by')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    description: text('description').notNull(),
    triggerType: text('trigger_type', { enum: CHAT_WORKFLOW_TRIGGERS }).notNull(),
    conditionJson: text('condition_json').notNull().default('{}'),
    actionType: text('action_type', { enum: CHAT_WORKFLOW_ACTIONS }).notNull(),
    actionConfigJson: text('action_config_json').notNull().default('{}'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    lastRunAt: integer('last_run_at', { mode: 'timestamp_ms' }),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_ai_workflows_ws_active')
      .on(t.workspaceId, t.isActive, t.createdAt)
      .where(isNull(t.deletedAt))
  ]
)

export const aiChatThreads = sqliteTable(
  'ai_chat_threads',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_ai_chat_threads_ws_user_updated')
      .on(t.workspaceId, t.userId, t.updatedAt)
      .where(isNull(t.deletedAt))
  ]
)

export const aiChatMessages = sqliteTable(
  'ai_chat_messages',
  {
    ...primaryIdColumn(),
    workspaceId: text('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    threadId: text('thread_id')
      .notNull()
      .references(() => aiChatThreads.id, { onDelete: 'cascade' }),
    role: text('role', { enum: CHAT_MESSAGE_ROLES }).notNull(),
    status: text('status', { enum: CHAT_MESSAGE_STATUSES }).notNull().default('complete'),
    content: text('content').notNull(),
    proposalId: text('proposal_id').references(() => aiActionProposals.id, {
      onDelete: 'set null'
    }),
    workflowId: text('workflow_id').references(() => aiWorkflows.id, { onDelete: 'set null' }),
    modelId: text('model_id'),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    traceJson: text('trace_json').notNull().default('[]'),
    followupsJson: text('followups_json').notNull().default('[]'),
    ...timestampColumns(),
    ...softDeleteColumns()
  },
  (t) => [
    index('idx_ai_chat_messages_thread_created')
      .on(t.threadId, t.createdAt)
      .where(isNull(t.deletedAt)),
    index('idx_ai_chat_messages_model_created').on(t.createdAt).where(isNotNull(t.modelId))
  ]
)
