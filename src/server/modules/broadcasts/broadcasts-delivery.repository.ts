import 'server-only'
import { and, asc, eq, exists, inArray, isNull, lt, notExists, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  platformBroadcastDeliveries as deliveries,
  platformBroadcasts as broadcasts,
  user
} from '@/server/db/schema'
import type { BroadcastKind } from '@/shared/broadcast-schemas'
import { eligibleOwnerCondition } from './broadcasts.repository'
import type { BroadcastBatchRecipient, BroadcastBatchResolution } from './broadcasts.types'

const WAITING_STATUSES = ['pending', 'sending'] as const

export async function findSendingBroadcastIds(db: AppDatabase, limit: number): Promise<string[]> {
  const rows = await db
    .select({ id: broadcasts.id })
    .from(broadcasts)
    .where(eq(broadcasts.status, 'sending'))
    .orderBy(asc(broadcasts.createdAt))
    .limit(limit)
  return rows.map((row) => row.id)
}

export async function acquireBroadcastLease(
  db: AppDatabase,
  broadcastId: string,
  now: Date,
  leaseMs: number
): Promise<boolean> {
  const rows = await db
    .update(broadcasts)
    .set({ leaseExpiresAt: new Date(now.getTime() + leaseMs) })
    .where(
      and(
        eq(broadcasts.id, broadcastId),
        eq(broadcasts.status, 'sending'),
        or(isNull(broadcasts.leaseExpiresAt), lt(broadcasts.leaseExpiresAt, now))
      )
    )
    .returning({ id: broadcasts.id })
  return rows.length > 0
}

export async function expireStaleDeliveries(
  db: AppDatabase,
  broadcastId: string,
  cutoffs: { broadcastBefore: Date; claimBefore: Date }
): Promise<void> {
  await db.batch([
    db
      .update(deliveries)
      .set({ status: 'failed', errorCode: 'UNCONFIRMED' })
      .where(
        and(
          eq(deliveries.broadcastId, broadcastId),
          eq(deliveries.status, 'sending'),
          lt(deliveries.claimedAt, cutoffs.claimBefore)
        )
      ),
    db
      .update(deliveries)
      .set({ status: 'failed', errorCode: 'EXPIRED' })
      .where(
        and(
          eq(deliveries.broadcastId, broadcastId),
          eq(deliveries.status, 'pending'),
          exists(
            db
              .select({ id: broadcasts.id })
              .from(broadcasts)
              .where(
                and(
                  eq(broadcasts.id, broadcastId),
                  lt(broadcasts.createdAt, cutoffs.broadcastBefore)
                )
              )
          )
        )
      )
  ])
}

export async function findOpenBatch(
  db: AppDatabase,
  broadcastId: string
): Promise<{ batchKey: string; attempts: number } | null> {
  const rows = await db
    .select({ batchKey: deliveries.batchKey, attempts: deliveries.attempts })
    .from(deliveries)
    .where(and(eq(deliveries.broadcastId, broadcastId), eq(deliveries.status, 'sending')))
    .limit(1)
  const row = rows[0]
  return row?.batchKey ? { batchKey: row.batchKey, attempts: row.attempts } : null
}

export async function claimNextBatch(
  db: AppDatabase,
  broadcastId: string,
  batchSizes: readonly number[],
  now: Date
): Promise<{ batchKey: string; attempts: number } | null> {
  const pending = and(eq(deliveries.broadcastId, broadcastId), eq(deliveries.status, 'pending'))
  const next = await db
    .select({ attempts: deliveries.attempts })
    .from(deliveries)
    .where(pending)
    .orderBy(asc(deliveries.attempts))
    .limit(1)
  if (!next[0]) return null

  const attempts = next[0].attempts
  const batchKey = crypto.randomUUID()
  await db
    .update(deliveries)
    .set({ status: 'sending', batchKey, claimedAt: now })
    .where(
      and(
        pending,
        inArray(
          deliveries.userId,
          db
            .select({ userId: deliveries.userId })
            .from(deliveries)
            .where(and(pending, eq(deliveries.attempts, attempts)))
            .orderBy(asc(deliveries.userId))
            .limit(batchSizes[Math.min(attempts, batchSizes.length - 1)])
        )
      )
    )
  return { batchKey, attempts }
}

export async function loadBatchRecipients(
  db: AppDatabase,
  broadcastId: string,
  batchKey: string,
  kind: BroadcastKind
): Promise<BroadcastBatchRecipient[]> {
  const inBatch = and(
    eq(deliveries.broadcastId, broadcastId),
    eq(deliveries.status, 'sending'),
    eq(deliveries.batchKey, batchKey)
  )
  const eligible = eligibleOwnerCondition(db, kind)
  await db
    .update(deliveries)
    .set({ status: 'skipped' })
    .where(
      and(
        inBatch,
        notExists(
          db
            .select({ id: user.id })
            .from(user)
            .where(and(eq(user.id, deliveries.userId), eligible))
        )
      )
    )
  return db
    .select({ userId: user.id, email: user.email })
    .from(deliveries)
    .innerJoin(user, eq(user.id, deliveries.userId))
    .where(inBatch)
    .orderBy(asc(user.id))
}

export async function resolveBatch(
  db: AppDatabase,
  broadcastId: string,
  batchKey: string,
  resolution: BroadcastBatchResolution,
  options: { errorCode?: string; now: Date }
): Promise<void> {
  const errorCode = options.errorCode?.slice(0, 64) ?? null
  const changes = {
    sent: { status: 'sent' as const, sentAt: options.now, errorCode: null },
    failed: { status: 'failed' as const, errorCode },
    release: { status: 'pending' as const, batchKey: null, claimedAt: null, errorCode },
    retry_smaller: {
      status: 'pending' as const,
      batchKey: null,
      claimedAt: null,
      errorCode,
      attempts: sql`${deliveries.attempts} + 1`
    }
  }
  await db
    .update(deliveries)
    .set(changes[resolution])
    .where(
      and(
        eq(deliveries.broadcastId, broadcastId),
        eq(deliveries.status, 'sending'),
        eq(deliveries.batchKey, batchKey)
      )
    )
}

export async function finishBroadcastRun(
  db: AppDatabase,
  broadcastId: string,
  lastErrorCode: string | null,
  now: Date
): Promise<void> {
  const cancelled = exists(
    db
      .select({ id: broadcasts.id })
      .from(broadcasts)
      .where(and(eq(broadcasts.id, broadcastId), eq(broadcasts.status, 'cancelled')))
  )
  const waiting = and(
    eq(deliveries.broadcastId, broadcastId),
    inArray(deliveries.status, [...WAITING_STATUSES])
  )
  await db.batch([
    db
      .update(deliveries)
      .set({ status: 'cancelled' })
      .where(
        and(eq(deliveries.broadcastId, broadcastId), eq(deliveries.status, 'pending'), cancelled)
      ),
    db
      .update(deliveries)
      .set({ status: 'failed', errorCode: 'UNCONFIRMED' })
      .where(
        and(eq(deliveries.broadcastId, broadcastId), eq(deliveries.status, 'sending'), cancelled)
      ),
    db
      .update(broadcasts)
      .set({
        leaseExpiresAt: null,
        lastErrorCode: lastErrorCode?.slice(0, 64) ?? null,
        updatedAt: now
      })
      .where(eq(broadcasts.id, broadcastId)),
    db
      .update(broadcasts)
      .set({ status: 'completed', completedAt: now })
      .where(
        and(
          eq(broadcasts.id, broadcastId),
          eq(broadcasts.status, 'sending'),
          notExists(db.select({ userId: deliveries.userId }).from(deliveries).where(waiting))
        )
      )
  ])
}
