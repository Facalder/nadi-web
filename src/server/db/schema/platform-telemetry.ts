import 'server-only'
import { isNotNull } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { SYSTEM_CRON_RUN_STATUSES, SYSTEM_ERROR_SOURCES } from '@/shared/platform-schemas'
import { nowMsDefault, primaryIdColumn } from '../columns'

export const systemCronRuns = sqliteTable(
  'system_cron_runs',
  {
    ...primaryIdColumn(),
    cronExpression: text('cron_expression').notNull(),
    status: text('status', { enum: SYSTEM_CRON_RUN_STATUSES }).notNull(),
    durationMs: integer('duration_ms').notNull().default(0),
    expiredProposalsCount: integer('expired_proposals_count').notNull().default(0),
    workspacesDueCount: integer('workspaces_due_count').notNull().default(0),
    workspacesScannedCount: integer('workspaces_scanned_count').notNull().default(0),
    workspacesSkippedCount: integer('workspaces_skipped_count').notNull().default(0),
    workspacesFailedCount: integer('workspaces_failed_count').notNull().default(0),
    trashPurgedCount: integer('trash_purged_count').notNull().default(0),
    errorCode: text('error_code'),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [index('idx_system_cron_runs_started').on(t.startedAt)]
)

export const systemErrorEvents = sqliteTable(
  'system_error_events',
  {
    ...primaryIdColumn(),
    source: text('source', { enum: SYSTEM_ERROR_SOURCES }).notNull(),
    code: text('code').notNull(),
    statusCode: integer('status_code').notNull().default(500),
    routePattern: text('route_pattern').notNull(),
    method: text('method'),
    requestId: text('request_id'),
    bucketKey: text('bucket_key'),
    occurrenceCount: integer('occurrence_count').notNull().default(1),
    occurredAt: integer('occurred_at', { mode: 'timestamp_ms' }).notNull().default(nowMsDefault)
  },
  (t) => [
    index('idx_system_error_events_occurred').on(t.occurredAt),
    index('idx_system_error_events_source_occurred').on(t.source, t.occurredAt),
    uniqueIndex('uq_system_error_events_bucket').on(t.bucketKey).where(isNotNull(t.bucketKey))
  ]
)
