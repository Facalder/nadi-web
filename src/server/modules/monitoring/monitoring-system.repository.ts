import 'server-only'
import { and, count, desc, gt, gte, isNotNull, max, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiAgentRuns,
  aiChatMessages,
  platformWatchRuns,
  systemCronRuns,
  systemErrorEvents
} from '@/server/db/schema'

const DAY_MS = 86_400_000

export async function loadSystemRows(db: AppDatabase, now: Date, limit: number) {
  const dayAgo = new Date(now.getTime() - DAY_MS)
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS)
  const occurrences = sql<number>`sum(${systemErrorEvents.occurrenceCount})`

  const [cronRuns, errorGroups, runUsage, chatUsage, watchUsage] = await db.batch([
    db
      .select({
        id: systemCronRuns.id,
        cronExpression: systemCronRuns.cronExpression,
        status: systemCronRuns.status,
        durationMs: systemCronRuns.durationMs,
        workspacesDueCount: systemCronRuns.workspacesDueCount,
        workspacesScannedCount: systemCronRuns.workspacesScannedCount,
        workspacesFailedCount: systemCronRuns.workspacesFailedCount,
        errorCode: systemCronRuns.errorCode,
        startedAt: systemCronRuns.startedAt
      })
      .from(systemCronRuns)
      .orderBy(desc(systemCronRuns.startedAt))
      .limit(limit),
    db
      .select({
        source: systemErrorEvents.source,
        code: systemErrorEvents.code,
        statusCode: systemErrorEvents.statusCode,
        routePattern: systemErrorEvents.routePattern,
        occurrences,
        lastOccurredAt: max(systemErrorEvents.occurredAt)
      })
      .from(systemErrorEvents)
      .where(gte(systemErrorEvents.occurredAt, dayAgo))
      .groupBy(
        systemErrorEvents.source,
        systemErrorEvents.code,
        systemErrorEvents.statusCode,
        systemErrorEvents.routePattern
      )
      .orderBy(desc(occurrences))
      .limit(50),
    db
      .select({
        modelId: aiAgentRuns.modelId,
        requests: count(),
        inputTokens: sql<number>`sum(${aiAgentRuns.inputTokens})`,
        outputTokens: sql<number>`sum(${aiAgentRuns.outputTokens})`
      })
      .from(aiAgentRuns)
      .where(
        and(
          gte(aiAgentRuns.createdAt, weekAgo),
          isNotNull(aiAgentRuns.modelId),
          gt(sql`${aiAgentRuns.inputTokens} + ${aiAgentRuns.outputTokens}`, 0)
        )
      )
      .groupBy(aiAgentRuns.modelId),
    db
      .select({
        modelId: aiChatMessages.modelId,
        requests: count(),
        inputTokens: sql<number>`sum(${aiChatMessages.inputTokens})`,
        outputTokens: sql<number>`sum(${aiChatMessages.outputTokens})`
      })
      .from(aiChatMessages)
      .where(
        and(
          gte(aiChatMessages.createdAt, weekAgo),
          sql`${aiChatMessages.modelId} IS NOT NULL`,
          gt(sql`${aiChatMessages.inputTokens} + ${aiChatMessages.outputTokens}`, 0)
        )
      )
      .groupBy(aiChatMessages.modelId),
    db
      .select({
        modelId: platformWatchRuns.modelId,
        requests: count(),
        inputTokens: sql<number>`sum(${platformWatchRuns.inputTokens})`,
        outputTokens: sql<number>`sum(${platformWatchRuns.outputTokens})`
      })
      .from(platformWatchRuns)
      .where(and(gte(platformWatchRuns.startedAt, weekAgo), isNotNull(platformWatchRuns.modelId)))
      .groupBy(platformWatchRuns.modelId)
  ])
  return { cronRuns, errorGroups, usage: [...runUsage, ...chatUsage, ...watchUsage] }
}
