import 'server-only'
import { and, eq } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { aiInsights, auditLogs, customerMessageSimulations } from '@/server/db/schema'

export async function acknowledgeInsightBatch(
  db: AppDatabase,
  options: {
    workspaceId: string
    insightId: string
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
) {
  await db.batch([
    db
      .update(aiInsights)
      .set({
        acknowledgedAt: options.now,
        acknowledgedBy: options.actorId,
        updatedAt: options.now
      })
      .where(
        and(eq(aiInsights.workspaceId, options.workspaceId), eq(aiInsights.id, options.insightId))
      ),
    db.insert(auditLogs).values({
      workspaceId: options.workspaceId,
      requestId: options.requestId ?? null,
      eventCategory: 'hitl',
      action: 'ai_insight.acknowledged',
      entityType: 'ai_insight',
      entityId: options.insightId,
      actorId: options.actorId,
      actorRole: options.actorRole,
      executionStatus: 'success',
      occurredAt: options.now
    })
  ])
}

export async function markSimulationOpened(
  db: AppDatabase,
  workspaceId: string,
  simulationId: string,
  now: Date
) {
  await db
    .update(customerMessageSimulations)
    .set({ status: 'opened', simulatedAt: now, updatedAt: now })
    .where(
      and(
        eq(customerMessageSimulations.workspaceId, workspaceId),
        eq(customerMessageSimulations.id, simulationId)
      )
    )
}
