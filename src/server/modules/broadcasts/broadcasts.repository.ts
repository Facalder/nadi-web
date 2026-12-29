import 'server-only'
import {
  and,
  count,
  desc,
  eq,
  exists,
  inArray,
  isNull,
  like,
  not,
  notExists,
  sql,
  type SQL
} from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  notificationPreferences,
  platformBroadcastDeliveries as deliveries,
  platformBroadcasts as broadcasts,
  user,
  workspaces
} from '@/server/db/schema'
import type {
  BroadcastDeliveryStatus,
  BroadcastKind,
  BroadcastStatus
} from '@/shared/broadcast-schemas'
import { APP_CONSTANTS } from '@/shared/constants'
import type { BroadcastRow } from './broadcasts.types'

const broadcastColumns = {
  id: broadcasts.id,
  kind: broadcasts.kind,
  subject: broadcasts.subject,
  message: broadcasts.message,
  status: broadcasts.status,
  lastErrorCode: broadcasts.lastErrorCode,
  createdAt: broadcasts.createdAt,
  completedAt: broadcasts.completedAt
}

export function eligibleOwnerCondition(db: AppDatabase, kind: BroadcastKind): SQL | undefined {
  const ownedActiveWorkspace = and(
    eq(workspaces.ownerId, user.id),
    eq(workspaces.status, 'active'),
    isNull(workspaces.deletedAt)
  )
  return and(
    eq(user.emailVerified, true),
    eq(user.banned, false),
    isNull(user.deletedAt),
    not(like(user.email, `%${APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN}`)),
    exists(db.select({ id: workspaces.id }).from(workspaces).where(ownedActiveWorkspace)),
    kind === 'product_update'
      ? notExists(
          db
            .select({ id: workspaces.id })
            .from(notificationPreferences)
            .innerJoin(workspaces, eq(workspaces.id, notificationPreferences.workspaceId))
            .where(
              and(
                ownedActiveWorkspace,
                eq(notificationPreferences.userId, user.id),
                like(notificationPreferences.mutedCategoriesJson, '%"product_update"%')
              )
            )
        )
      : undefined
  )
}

export async function countEligibleOwners(db: AppDatabase, kind: BroadcastKind): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(user)
    .where(eligibleOwnerCondition(db, kind))
  return rows[0]?.total ?? 0
}

export async function findBroadcast(db: AppDatabase, id: string): Promise<BroadcastRow | null> {
  const rows = await db
    .select(broadcastColumns)
    .from(broadcasts)
    .where(eq(broadcasts.id, id))
    .limit(1)
  return rows[0] ?? null
}

export async function listRecentBroadcasts(
  db: AppDatabase,
  limit: number
): Promise<BroadcastRow[]> {
  return db
    .select(broadcastColumns)
    .from(broadcasts)
    .orderBy(desc(broadcasts.createdAt))
    .limit(limit)
}

export async function countDeliveriesByStatus(
  db: AppDatabase,
  broadcastIds: readonly string[]
): Promise<Array<{ broadcastId: string; status: BroadcastDeliveryStatus; total: number }>> {
  if (broadcastIds.length === 0) return []
  return db
    .select({
      broadcastId: deliveries.broadcastId,
      status: deliveries.status,
      total: count()
    })
    .from(deliveries)
    .where(inArray(deliveries.broadcastId, [...broadcastIds]))
    .groupBy(deliveries.broadcastId, deliveries.status)
}

type BroadcastAudit = {
  actorId: string
  actorRole: string
  requestId?: string
  now: Date
}

function auditStatement(
  db: AppDatabase,
  action: string,
  broadcastId: string,
  detail: Record<string, unknown>,
  audit: BroadcastAudit
) {
  return db.insert(auditLogs).values({
    workspaceId: null,
    requestId: audit.requestId ?? null,
    eventCategory: 'platform',
    action,
    entityType: 'platform_broadcast',
    entityId: broadcastId,
    actorId: audit.actorId,
    actorRole: audit.actorRole,
    humanDiffJson: JSON.stringify(detail),
    executionStatus: 'success',
    occurredAt: audit.now
  })
}

export async function createBroadcastWithDeliveries(
  db: AppDatabase,
  input: { id: string; kind: BroadcastKind; subject: string; message: string },
  audit: BroadcastAudit
): Promise<void> {
  await db.batch([
    db.insert(broadcasts).values({
      ...input,
      createdBy: audit.actorId,
      createdAt: audit.now,
      updatedAt: audit.now
    }),
    db.insert(deliveries).select(
      db
        .select({
          broadcastId: sql<string>`${input.id}`.as('broadcast_id'),
          userId: user.id,
          status: sql<BroadcastDeliveryStatus>`'pending'`.as('status'),
          attempts: sql<number>`0`.as('attempts'),
          batchKey: sql<string | null>`NULL`.as('batch_key'),
          claimedAt: sql<Date | null>`NULL`.as('claimed_at'),
          errorCode: sql<string | null>`NULL`.as('error_code'),
          sentAt: sql<Date | null>`NULL`.as('sent_at')
        })
        .from(user)
        .where(eligibleOwnerCondition(db, input.kind))
    ),
    auditStatement(
      db,
      'platform.broadcast_created',
      input.id,
      { kind: input.kind, subject: input.subject },
      audit
    )
  ])
}

export async function cancelBroadcast(
  db: AppDatabase,
  broadcastId: string,
  audit: BroadcastAudit
): Promise<void> {
  const cancelled: BroadcastStatus = 'cancelled'
  await db.batch([
    db
      .update(broadcasts)
      .set({ status: cancelled, completedAt: audit.now, updatedAt: audit.now })
      .where(and(eq(broadcasts.id, broadcastId), eq(broadcasts.status, 'sending'))),
    db
      .update(deliveries)
      .set({ status: 'cancelled' })
      .where(and(eq(deliveries.broadcastId, broadcastId), eq(deliveries.status, 'pending'))),
    auditStatement(db, 'platform.broadcast_cancelled', broadcastId, {}, audit)
  ])
}
