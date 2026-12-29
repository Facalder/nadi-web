import 'server-only'
import { sql } from 'drizzle-orm'
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import {
  ANALYSIS_SOURCES,
  INCIDENT_KINDS,
  INCIDENT_SCOPES,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  WATCH_AI_STATUSES,
  WATCH_RUN_STATUSES,
  WATCH_TRIGGERS
} from '@/shared/monitoring-schemas'
import { primaryIdColumn, timestampColumns } from '../columns'
import { user } from './user'
import { workspaces } from './workspaces'

export const platformIncidents = sqliteTable(
  'platform_incidents',
  {
    ...primaryIdColumn(),
    dedupKey: text('dedup_key').notNull(),
    kind: text('kind', { enum: INCIDENT_KINDS }).notNull(),
    scope: text('scope', { enum: INCIDENT_SCOPES }).notNull(),
    severity: text('severity', { enum: INCIDENT_SEVERITIES }).notNull(),
    status: text('status', { enum: INCIDENT_STATUSES }).notNull().default('open'),
    workspaceId: text('workspace_id').references(() => workspaces.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    cause: text('cause').notNull(),
    action: text('action').notNull(),
    metricsJson: text('metrics_json').notNull().default('{}'),
    analysisSource: text('analysis_source', { enum: ANALYSIS_SOURCES }).notNull().default('rule'),
    analysisAttempts: integer('analysis_attempts').notNull().default(0),
    detectionCount: integer('detection_count').notNull().default(1),
    openedAt: integer('opened_at', { mode: 'timestamp_ms' }).notNull(),
    lastDetectedAt: integer('last_detected_at', { mode: 'timestamp_ms' }).notNull(),
    acknowledgedAt: integer('acknowledged_at', { mode: 'timestamp_ms' }),
    acknowledgedBy: text('acknowledged_by').references(() => user.id, { onDelete: 'set null' }),
    acknowledgedNote: text('acknowledged_note'),
    resolvedAt: integer('resolved_at', { mode: 'timestamp_ms' }),
    ...timestampColumns()
  },
  (t) => [
    uniqueIndex('uq_platform_incidents_active_key')
      .on(t.dedupKey)
      .where(sql`${t.status} <> 'resolved'`),
    index('idx_platform_incidents_status_opened').on(t.status, t.openedAt),
    index('idx_platform_incidents_key_resolved').on(t.dedupKey, t.resolvedAt),
    index('idx_platform_incidents_workspace').on(t.workspaceId, t.openedAt)
  ]
)

export const platformIncidentReceipts = sqliteTable(
  'platform_incident_receipts',
  {
    incidentId: text('incident_id')
      .notNull()
      .references(() => platformIncidents.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    seenAt: integer('seen_at', { mode: 'timestamp_ms' }),
    emailAttemptedAt: integer('email_attempted_at', { mode: 'timestamp_ms' }),
    emailedAt: integer('emailed_at', { mode: 'timestamp_ms' }),
    emailCount: integer('email_count').notNull().default(0)
  },
  (t) => [
    primaryKey({ columns: [t.incidentId, t.userId] }),
    index('idx_platform_incident_receipts_user').on(t.userId, t.emailedAt)
  ]
)

export const platformWatchRuns = sqliteTable(
  'platform_watch_runs',
  {
    ...primaryIdColumn(),
    slotKey: text('slot_key').notNull(),
    trigger: text('trigger', { enum: WATCH_TRIGGERS }).notNull(),
    status: text('status', { enum: WATCH_RUN_STATUSES }).notNull().default('running'),
    storesChecked: integer('stores_checked', { mode: 'boolean' }).notNull().default(false),
    openedCount: integer('opened_count').notNull().default(0),
    resolvedCount: integer('resolved_count').notNull().default(0),
    activeCount: integer('active_count').notNull().default(0),
    emailsSentCount: integer('emails_sent_count').notNull().default(0),
    aiStatus: text('ai_status', { enum: WATCH_AI_STATUSES }).notNull().default('not_needed'),
    modelId: text('model_id'),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    summary: text('summary'),
    summarySource: text('summary_source', { enum: ANALYSIS_SOURCES }),
    errorCode: text('error_code'),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' })
  },
  (t) => [
    uniqueIndex('uq_platform_watch_runs_slot').on(t.slotKey),
    index('idx_platform_watch_runs_started').on(t.startedAt)
  ]
)
