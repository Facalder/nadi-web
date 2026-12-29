import 'server-only'
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import {
  BROADCAST_DELIVERY_STATUSES,
  BROADCAST_KINDS,
  BROADCAST_STATUSES
} from '@/shared/broadcast-schemas'
import { primaryIdColumn, timestampColumns } from '../columns'
import { user } from './user'

export const platformBroadcasts = sqliteTable(
  'platform_broadcasts',
  {
    ...primaryIdColumn(),
    kind: text('kind', { enum: BROADCAST_KINDS }).notNull(),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    status: text('status', { enum: BROADCAST_STATUSES }).notNull().default('sending'),
    lastErrorCode: text('last_error_code'),
    leaseExpiresAt: integer('lease_expires_at', { mode: 'timestamp_ms' }),
    createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
    ...timestampColumns()
  },
  (t) => [index('idx_platform_broadcasts_status_created').on(t.status, t.createdAt)]
)

export const platformBroadcastDeliveries = sqliteTable(
  'platform_broadcast_deliveries',
  {
    broadcastId: text('broadcast_id')
      .notNull()
      .references(() => platformBroadcasts.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: text('status', { enum: BROADCAST_DELIVERY_STATUSES }).notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    batchKey: text('batch_key'),
    claimedAt: integer('claimed_at', { mode: 'timestamp_ms' }),
    errorCode: text('error_code'),
    sentAt: integer('sent_at', { mode: 'timestamp_ms' })
  },
  (t) => [
    primaryKey({ columns: [t.broadcastId, t.userId] }),
    index('idx_broadcast_deliveries_status').on(t.broadcastId, t.status, t.attempts)
  ]
)
