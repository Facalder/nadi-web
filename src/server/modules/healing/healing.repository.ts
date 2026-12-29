import 'server-only'
import { and, desc, eq, gte, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, selfHealExecutions } from '@/server/db/schema'
import type {
  HealingPlaybookKey,
  HealingScope,
  HealingStatus,
  HealingTrigger
} from '@/shared/healing-schemas'
import type { HealingExecutionRow, PlaybookHistorySnapshot } from './healing.types'

const HOUR_MS = 60 * 60_000

export async function claimHealingSlot(
  db: AppDatabase,
  params: {
    slotKey: string
    scope: HealingScope
    workspaceId: string | null
    playbookKey: HealingPlaybookKey
    trigger: HealingTrigger
    now: Date
  }
): Promise<string | null> {
  const rows = await db
    .insert(selfHealExecutions)
    .values({
      id: crypto.randomUUID(),
      slotKey: params.slotKey,
      scope: params.scope,
      workspaceId: params.workspaceId,
      playbookKey: params.playbookKey,
      trigger: params.trigger,
      status: 'running',
      startedAt: params.now
    })
    .onConflictDoNothing()
    .returning({ id: selfHealExecutions.id })
  return rows[0]?.id ?? null
}

export async function loadPlaybookHistory(
  db: AppDatabase,
  params: {
    scope: HealingScope
    workspaceId: string | null
    playbookKey: HealingPlaybookKey
    now: Date
  }
): Promise<PlaybookHistorySnapshot> {
  const hourAgo = new Date(params.now.getTime() - HOUR_MS)
  const scopeFilter = and(
    eq(selfHealExecutions.scope, params.scope),
    eq(selfHealExecutions.playbookKey, params.playbookKey),
    params.workspaceId === null
      ? isNull(selfHealExecutions.workspaceId)
      : eq(selfHealExecutions.workspaceId, params.workspaceId)
  )
  const [recent, lastHour] = await db.batch([
    db
      .select({ status: selfHealExecutions.status, startedAt: selfHealExecutions.startedAt })
      .from(selfHealExecutions)
      .where(scopeFilter)
      .orderBy(desc(selfHealExecutions.startedAt))
      .limit(5),
    db
      .select({ id: selfHealExecutions.id })
      .from(selfHealExecutions)
      .where(and(scopeFilter, gte(selfHealExecutions.startedAt, hourAgo)))
  ])
  return {
    recentStatuses: recent.map((row) => row.status),
    runsInLastHour: lastHour.length,
    lastStartedAtMs: recent[0]?.startedAt.getTime() ?? null
  }
}

export async function finishHealingExecutionBatch(
  db: AppDatabase,
  params: {
    executionId: string
    scope: HealingScope
    workspaceId: string | null
    playbookKey: HealingPlaybookKey
    status: HealingStatus
    affectedCount: number
    beforeJson: string
    afterJson: string
    summary: string
    errorCode?: string | null
    actorId: string | null
    actorRole: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(selfHealExecutions)
      .set({
        status: params.status,
        affectedCount: params.affectedCount,
        beforeJson: params.beforeJson,
        afterJson: params.afterJson,
        summary: params.summary,
        errorCode: params.errorCode ?? null,
        completedAt: params.now
      })
      .where(eq(selfHealExecutions.id, params.executionId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      eventCategory: params.scope === 'platform' ? 'platform' : 'hitl',
      action: `self_heal.${params.playbookKey}`,
      entityType: 'self_heal_execution',
      entityId: params.executionId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: params.status === 'failed' ? 'failed' : 'success',
      occurredAt: params.now
    })
  ])
}

export async function listHealingExecutions(
  db: AppDatabase,
  params: { scope: HealingScope; workspaceId: string | null; limit: number }
): Promise<HealingExecutionRow[]> {
  return db
    .select()
    .from(selfHealExecutions)
    .where(
      and(
        eq(selfHealExecutions.scope, params.scope),
        params.workspaceId === null
          ? isNull(selfHealExecutions.workspaceId)
          : eq(selfHealExecutions.workspaceId, params.workspaceId)
      )
    )
    .orderBy(desc(selfHealExecutions.startedAt))
    .limit(params.limit)
}
