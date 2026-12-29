import 'server-only'
import { and, eq, inArray, lt, lte } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  platformBroadcastDeliveries,
  platformBroadcasts,
  platformWatchRuns
} from '@/server/db/schema'
import { evaluateBlastRadius, HEALING_LIMITS } from '@/shared/healing-schemas'
import type { PlaybookExecutionOutcome } from './healing.types'

const MINUTE_MS = 60_000

export async function healStaleWatchRuns(
  db: AppDatabase,
  now: Date
): Promise<PlaybookExecutionOutcome> {
  const cutoff = new Date(now.getTime() - HEALING_LIMITS.staleRunMinutes * MINUTE_MS)
  const stale = await db
    .select({ id: platformWatchRuns.id })
    .from(platformWatchRuns)
    .where(and(eq(platformWatchRuns.status, 'running'), lt(platformWatchRuns.startedAt, cutoff)))
    .limit(HEALING_LIMITS.maxAffectedPerRun + 1)

  if (stale.length === 0) {
    return {
      status: 'skipped',
      affectedCount: 0,
      before: { staleWatchRuns: 0 },
      after: { staleWatchRuns: 0 },
      summary: 'Tidak ada pemeriksaan pemantauan yang menggantung.'
    }
  }
  if (evaluateBlastRadius(stale.length) === 'blocked_blast_radius') {
    return {
      status: 'blocked_blast_radius',
      affectedCount: stale.length,
      before: { staleWatchRuns: stale.length },
      after: { staleWatchRuns: stale.length },
      summary: 'Terlalu banyak proses menggantung, perlu pemeriksaan admin.'
    }
  }
  const ids = stale.map((row) => row.id)
  await db
    .update(platformWatchRuns)
    .set({ status: 'failed', errorCode: 'STALE_RUN_RECOVERED', completedAt: now })
    .where(inArray(platformWatchRuns.id, ids))
  return {
    status: 'succeeded',
    affectedCount: ids.length,
    before: { staleWatchRuns: ids.length },
    after: { staleWatchRuns: 0, recovered: ids.length },
    summary: `Memulihkan ${ids.length} proses pemantauan yang menggantung.`
  }
}

export async function healStaleBroadcastLeases(
  db: AppDatabase,
  now: Date
): Promise<PlaybookExecutionOutcome> {
  const cutoff = new Date(now.getTime() - HEALING_LIMITS.staleRunMinutes * MINUTE_MS)
  const staleDeliveries = await db
    .select({
      broadcastId: platformBroadcastDeliveries.broadcastId,
      userId: platformBroadcastDeliveries.userId
    })
    .from(platformBroadcastDeliveries)
    .where(
      and(
        eq(platformBroadcastDeliveries.status, 'sending'),
        lt(platformBroadcastDeliveries.claimedAt, cutoff)
      )
    )
    .limit(HEALING_LIMITS.maxAffectedPerRun + 1)

  if (staleDeliveries.length === 0) {
    return {
      status: 'skipped',
      affectedCount: 0,
      before: { staleDeliveries: 0 },
      after: { staleDeliveries: 0 },
      summary: 'Tidak ada antrean email yang macet.'
    }
  }
  if (evaluateBlastRadius(staleDeliveries.length) === 'blocked_blast_radius') {
    return {
      status: 'blocked_blast_radius',
      affectedCount: staleDeliveries.length,
      before: { staleDeliveries: staleDeliveries.length },
      after: { staleDeliveries: staleDeliveries.length },
      summary: 'Terlalu banyak antrean email macet, perlu pemeriksaan admin.'
    }
  }

  const broadcastIds = [...new Set(staleDeliveries.map((row) => row.broadcastId))]
  await db.batch([
    db
      .update(platformBroadcastDeliveries)
      .set({ status: 'pending', claimedAt: null, batchKey: null })
      .where(
        and(
          eq(platformBroadcastDeliveries.status, 'sending'),
          lt(platformBroadcastDeliveries.claimedAt, cutoff),
          inArray(platformBroadcastDeliveries.broadcastId, broadcastIds)
        )
      ),
    db
      .update(platformBroadcasts)
      .set({ leaseExpiresAt: null, updatedAt: now })
      .where(
        and(
          inArray(platformBroadcasts.id, broadcastIds),
          lte(platformBroadcasts.leaseExpiresAt, now)
        )
      )
  ])
  return {
    status: 'succeeded',
    affectedCount: staleDeliveries.length,
    before: { staleDeliveries: staleDeliveries.length },
    after: { staleDeliveries: 0, released: staleDeliveries.length },
    summary: `Melepaskan ${staleDeliveries.length} antrean email yang sempat macet.`
  }
}

export async function healStaleAiRuns(
  db: AppDatabase,
  now: Date,
  workspaceId: string | null
): Promise<PlaybookExecutionOutcome> {
  const cutoff = new Date(now.getTime() - HEALING_LIMITS.staleRunMinutes * MINUTE_MS)
  const staleRuns = await db
    .select({ id: aiAgentRuns.id })
    .from(aiAgentRuns)
    .where(
      and(
        eq(aiAgentRuns.status, 'running'),
        lt(aiAgentRuns.startedAt, cutoff),
        workspaceId ? eq(aiAgentRuns.workspaceId, workspaceId) : undefined
      )
    )
    .limit(HEALING_LIMITS.maxAffectedPerRun + 1)

  const expiredProposals = workspaceId
    ? await db
        .select({ id: aiActionProposals.id })
        .from(aiActionProposals)
        .where(
          and(
            eq(aiActionProposals.workspaceId, workspaceId),
            eq(aiActionProposals.status, 'pending_approval'),
            lte(aiActionProposals.expiresAt, now)
          )
        )
        .limit(HEALING_LIMITS.maxAffectedPerRun + 1)
    : []

  const totalAffected = staleRuns.length + expiredProposals.length
  if (totalAffected === 0) {
    return {
      status: 'skipped',
      affectedCount: 0,
      before: { staleAiRuns: 0, expiredProposals: 0 },
      after: { staleAiRuns: 0, expiredProposals: 0 },
      summary: 'Tidak ada pemeriksaan asisten yang macet.'
    }
  }
  if (evaluateBlastRadius(totalAffected) === 'blocked_blast_radius') {
    return {
      status: 'blocked_blast_radius',
      affectedCount: totalAffected,
      before: { staleAiRuns: staleRuns.length, expiredProposals: expiredProposals.length },
      after: { staleAiRuns: staleRuns.length, expiredProposals: expiredProposals.length },
      summary: 'Terlalu banyak proses asisten macet sekaligus, perlu pemeriksaan manual.'
    }
  }

  const runIds = staleRuns.map((row) => row.id)
  const proposalIds = expiredProposals.map((row) => row.id)
  if (runIds.length > 0 && proposalIds.length > 0) {
    await db.batch([
      db
        .update(aiAgentRuns)
        .set({ status: 'failed', errorCode: 'STALE_RUN_RECOVERED', completedAt: now })
        .where(inArray(aiAgentRuns.id, runIds)),
      db
        .update(aiActionProposals)
        .set({ status: 'expired', updatedAt: now })
        .where(inArray(aiActionProposals.id, proposalIds))
    ])
  } else if (runIds.length > 0) {
    await db
      .update(aiAgentRuns)
      .set({ status: 'failed', errorCode: 'STALE_RUN_RECOVERED', completedAt: now })
      .where(inArray(aiAgentRuns.id, runIds))
  } else {
    await db
      .update(aiActionProposals)
      .set({ status: 'expired', updatedAt: now })
      .where(inArray(aiActionProposals.id, proposalIds))
  }

  return {
    status: 'succeeded',
    affectedCount: totalAffected,
    before: { staleAiRuns: runIds.length, expiredProposals: proposalIds.length },
    after: { staleAiRuns: 0, expiredProposals: 0, recovered: totalAffected },
    summary: `Memulihkan ${runIds.length} proses asisten macet dan ${proposalIds.length} saran kedaluwarsa.`
  }
}
