import 'server-only'
import { and, desc, eq, inArray, isNull, lt, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { aiActionProposals, auditLogs, user, workspaceAiPolicies } from '@/server/db/schema'
import type { AuditEventCategory } from '@/shared/enums'

export async function findWorkspaceAiPolicy(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({
      workspaceId: workspaceAiPolicies.workspaceId,
      proactiveScanEnabled: workspaceAiPolicies.proactiveScanEnabled,
      scanIntervalHours: workspaceAiPolicies.scanIntervalHours,
      scanIntervalMinutes: workspaceAiPolicies.scanIntervalMinutes,
      lastProactiveScanAt: workspaceAiPolicies.lastProactiveScanAt,
      nextScheduledScanAt: workspaceAiPolicies.nextScheduledScanAt,
      lastDataMutatedAt: workspaceAiPolicies.lastDataMutatedAt,
      killSwitchActive: workspaceAiPolicies.killSwitchActive,
      killSwitchReason: workspaceAiPolicies.killSwitchReason,
      killSwitchTriggeredBy: workspaceAiPolicies.killSwitchTriggeredBy,
      killSwitchTriggeredAt: workspaceAiPolicies.killSwitchTriggeredAt,
      maxPoAmountIdr: workspaceAiPolicies.maxPoAmountIdr,
      maxDiscountPercent: workspaceAiPolicies.maxDiscountPercent,
      managerMaxPoAmountIdr: workspaceAiPolicies.managerMaxPoAmountIdr,
      managerMaxDiscountPercent: workspaceAiPolicies.managerMaxDiscountPercent,
      autoRestockEnabled: workspaceAiPolicies.autoRestockEnabled,
      autoRestockMaxOrderIdr: workspaceAiPolicies.autoRestockMaxOrderIdr,
      autoRestockDailyMaxIdr: workspaceAiPolicies.autoRestockDailyMaxIdr,
      updatedBy: workspaceAiPolicies.updatedBy,
      updatedAt: workspaceAiPolicies.updatedAt
    })
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
    .limit(1)
  return rows[0] ?? null
}

export async function updateAiPolicyBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    actorId: string
    actorRole: string
    updates: {
      proactiveScanEnabled?: boolean
      scanIntervalHours?: number
      scanIntervalMinutes?: number
      nextScheduledScanAt?: Date | null
      maxPoAmountIdr?: number
      maxDiscountPercent?: number
      managerMaxPoAmountIdr?: number
      managerMaxDiscountPercent?: number
      autoRestockEnabled?: boolean
      autoRestockMaxOrderIdr?: number
      autoRestockDailyMaxIdr?: number
    }
    humanDiffJson: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(workspaceAiPolicies)
      .set({
        ...params.updates,
        updatedBy: params.actorId,
        updatedAt: params.now
      })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'governance',
      action: 'ai_policy_updated',
      entityType: 'workspace_ai_policy',
      entityId: params.workspaceId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      humanDiffJson: params.humanDiffJson,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function activateKillSwitchBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    actorId: string
    actorRole: string
    reason: string
    previousKillSwitchActive: boolean
    requestId?: string
    now: Date
  }
): Promise<number> {
  const [, haltedRows] = await db.batch([
    db
      .update(workspaceAiPolicies)
      .set({
        killSwitchActive: true,
        killSwitchReason: params.reason,
        killSwitchTriggeredBy: params.actorId,
        killSwitchTriggeredAt: params.now,
        updatedBy: params.actorId,
        updatedAt: params.now
      })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db
      .update(aiActionProposals)
      .set({
        status: 'halted_by_kill_switch',
        decidedBy: params.actorId,
        decidedAt: params.now,
        decisionNote: params.reason,
        updatedAt: params.now
      })
      .where(
        and(
          eq(aiActionProposals.workspaceId, params.workspaceId),
          inArray(aiActionProposals.status, ['draft', 'pending_approval']),
          isNull(aiActionProposals.deletedAt)
        )
      )
      .returning({ id: aiActionProposals.id }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'governance',
      action: 'kill_switch_activated',
      entityType: 'workspace_ai_policy',
      entityId: params.workspaceId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      humanDiffJson: JSON.stringify({
        before: { killSwitchActive: params.previousKillSwitchActive },
        after: { killSwitchActive: true, reason: params.reason }
      }),
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
  return haltedRows.length
}

export async function deactivateKillSwitchBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    actorId: string
    actorRole: string
    nextScheduledScanAt: Date | null
    note: string | null
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(workspaceAiPolicies)
      .set({
        killSwitchActive: false,
        killSwitchReason: null,
        nextScheduledScanAt: params.nextScheduledScanAt,
        updatedBy: params.actorId,
        updatedAt: params.now
      })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'governance',
      action: 'kill_switch_deactivated',
      entityType: 'workspace_ai_policy',
      entityId: params.workspaceId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      humanDiffJson: JSON.stringify({
        before: { killSwitchActive: true },
        after: { killSwitchActive: false, note: params.note }
      }),
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function listAuditLogsCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    eventCategory?: AuditEventCategory
    entityType?: string
    cursorOccurredAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [eq(auditLogs.workspaceId, params.workspaceId)]
  if (params.eventCategory) {
    conditions.push(eq(auditLogs.eventCategory, params.eventCategory))
  }
  if (params.entityType) {
    conditions.push(eq(auditLogs.entityType, params.entityType))
  }
  if (params.cursorOccurredAt && params.cursorId) {
    const cursorFilter = or(
      lt(auditLogs.occurredAt, params.cursorOccurredAt),
      and(eq(auditLogs.occurredAt, params.cursorOccurredAt), lt(auditLogs.id, params.cursorId))
    )
    if (cursorFilter) {
      conditions.push(cursorFilter)
    }
  }

  return db
    .select({
      id: auditLogs.id,
      workspaceId: auditLogs.workspaceId,
      requestId: auditLogs.requestId,
      eventCategory: auditLogs.eventCategory,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      actorId: auditLogs.actorId,
      actorName: user.name,
      actorRole: auditLogs.actorRole,
      maskedDataRefsJson: auditLogs.maskedDataRefsJson,
      initialDraftJson: auditLogs.initialDraftJson,
      humanDiffJson: auditLogs.humanDiffJson,
      executionStatus: auditLogs.executionStatus,
      occurredAt: auditLogs.occurredAt
    })
    .from(auditLogs)
    .leftJoin(user, eq(auditLogs.actorId, user.id))
    .where(and(...conditions))
    .orderBy(desc(auditLogs.occurredAt), desc(auditLogs.id))
    .limit(params.limit + 1)
}
