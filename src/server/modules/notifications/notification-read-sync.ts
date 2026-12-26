import 'server-only'
import { and, count, eq, isNull, sql } from 'drizzle-orm'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import {
  aiActionProposals,
  aiInsights,
  notificationReads,
  notifications,
  workspaceMembers
} from '@/server/db/schema'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { bumpNotificationVersion } from './notification-version'

export async function insertEntityNotificationReads(
  db: AppDatabase,
  input: {
    workspaceId: string
    userId: string
    entityType: string
    entityId: string
    now: Date
  }
): Promise<void> {
  await db
    .insert(notificationReads)
    .select(
      db
        .select({
          notificationId: notifications.id,
          userId: workspaceMembers.userId,
          readAt: sql<Date>`${input.now.getTime()}`.as('read_at')
        })
        .from(notifications)
        .innerJoin(
          workspaceMembers,
          and(
            eq(workspaceMembers.workspaceId, notifications.workspaceId),
            isNull(workspaceMembers.deletedAt)
          )
        )
        .where(
          and(
            eq(notifications.workspaceId, input.workspaceId),
            eq(notifications.entityType, input.entityType),
            eq(notifications.entityId, input.entityId)
          )
        )
    )
    .onConflictDoNothing()
}

export async function acknowledgeInsightsByRunId(
  db: AppDatabase,
  input: { workspaceId: string; actorId: string; runId: string; now: Date }
): Promise<void> {
  await db
    .update(aiInsights)
    .set({
      acknowledgedAt: input.now,
      acknowledgedBy: input.actorId,
      updatedAt: input.now
    })
    .where(
      and(
        eq(aiInsights.workspaceId, input.workspaceId),
        eq(aiInsights.runId, input.runId),
        isNull(aiInsights.acknowledgedAt),
        isNull(aiInsights.deletedAt)
      )
    )
}

export async function acknowledgeAllWorkspaceInsights(
  db: AppDatabase,
  input: { workspaceId: string; actorId: string; now: Date }
): Promise<void> {
  await db
    .update(aiInsights)
    .set({
      acknowledgedAt: input.now,
      acknowledgedBy: input.actorId,
      updatedAt: input.now
    })
    .where(
      and(
        eq(aiInsights.workspaceId, input.workspaceId),
        isNull(aiInsights.acknowledgedAt),
        isNull(aiInsights.deletedAt)
      )
    )
}

export async function hasPendingProposalsForRun(
  db: AppDatabase,
  workspaceId: string,
  runId: string
): Promise<boolean> {
  const rows = await db
    .select({ total: count().mapWith(Number) })
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        eq(aiActionProposals.runId, runId),
        eq(aiActionProposals.status, 'pending_approval'),
        isNull(aiActionProposals.deletedAt)
      )
    )
  return (rows[0]?.total ?? 0) > 0
}

export async function markEntityNotificationsReadSafe(
  actor: AuthActor,
  target: { entityType: string; entityId: string },
  bindings: RuntimeBindings
): Promise<void> {
  try {
    const workspace = requireActiveWorkspace(actor)
    await insertEntityNotificationReads(requireDb(bindings), {
      workspaceId: workspace.workspaceId,
      userId: actor.userId,
      entityType: target.entityType,
      entityId: target.entityId,
      now: new Date()
    })
    await bumpNotificationVersion(workspace.workspaceId, bindings)
  } catch (error) {
    getLogger().warn(
      { err: error, entityType: target.entityType, entityId: target.entityId },
      'Gagal menyinkronkan status baca notifikasi'
    )
  }
}
