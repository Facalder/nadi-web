import 'server-only'
import { and, asc, count, desc, eq, isNull, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { aiWorkflows, auditLogs, trash, workspaces } from '@/server/db/schema'
import type { ChatWorkflowActionValue, ChatWorkflowTriggerValue } from '@/shared/chat-schemas'
import { computeTrashPurgeDate } from '@/server/api/module-helpers'
export { recordWorkflowRunBatch } from './chat-workflows-run.repository'

const WORKFLOW_COLUMNS = {
  id: aiWorkflows.id,
  workspaceId: aiWorkflows.workspaceId,
  createdBy: aiWorkflows.createdBy,
  name: aiWorkflows.name,
  description: aiWorkflows.description,
  triggerType: aiWorkflows.triggerType,
  conditionJson: aiWorkflows.conditionJson,
  actionType: aiWorkflows.actionType,
  actionConfigJson: aiWorkflows.actionConfigJson,
  isActive: aiWorkflows.isActive,
  lastRunAt: aiWorkflows.lastRunAt,
  createdAt: aiWorkflows.createdAt
}

export async function countWorkspaceWorkflows(
  db: AppDatabase,
  workspaceId: string
): Promise<number> {
  const rows = await db
    .select({ total: count() })
    .from(aiWorkflows)
    .where(and(eq(aiWorkflows.workspaceId, workspaceId), isNull(aiWorkflows.deletedAt)))
  return rows[0]?.total ?? 0
}

export async function listWorkspaceWorkflows(db: AppDatabase, workspaceId: string) {
  return db
    .select(WORKFLOW_COLUMNS)
    .from(aiWorkflows)
    .where(and(eq(aiWorkflows.workspaceId, workspaceId), isNull(aiWorkflows.deletedAt)))
    .orderBy(desc(aiWorkflows.createdAt))
    .limit(50)
}

export async function listActiveWorkflowsForCron(db: AppDatabase, limit = 50) {
  return db
    .select({
      ...WORKFLOW_COLUMNS,
      timezone: workspaces.timezone
    })
    .from(aiWorkflows)
    .innerJoin(
      workspaces,
      and(
        eq(workspaces.id, aiWorkflows.workspaceId),
        eq(workspaces.status, 'active'),
        isNull(workspaces.deletedAt)
      )
    )
    .where(and(eq(aiWorkflows.isActive, true), isNull(aiWorkflows.deletedAt)))
    .orderBy(
      sql`CASE WHEN ${aiWorkflows.lastRunAt} IS NULL THEN 0 ELSE 1 END`,
      asc(aiWorkflows.lastRunAt),
      asc(aiWorkflows.createdAt)
    )
    .limit(limit)
}

export async function findWorkspaceWorkflow(db: AppDatabase, workspaceId: string, id: string) {
  const rows = await db
    .select(WORKFLOW_COLUMNS)
    .from(aiWorkflows)
    .where(
      and(
        eq(aiWorkflows.id, id),
        eq(aiWorkflows.workspaceId, workspaceId),
        isNull(aiWorkflows.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function insertWorkflowBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    actorId: string
    actorRole: string
    name: string
    description: string
    triggerType: ChatWorkflowTriggerValue
    conditionJson: string
    actionType: ChatWorkflowActionValue
    actionConfigJson: string
    requestId?: string
    now: Date
  }
) {
  await db.batch([
    db.insert(aiWorkflows).values({
      id: params.id,
      workspaceId: params.workspaceId,
      createdBy: params.actorId,
      name: params.name,
      description: params.description,
      triggerType: params.triggerType,
      conditionJson: params.conditionJson,
      actionType: params.actionType,
      actionConfigJson: params.actionConfigJson,
      isActive: true,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'hitl',
      action: 'ai_workflow.created',
      entityType: 'ai_workflow',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function updateWorkflowBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    id: string
    patch: {
      name: string
      description: string
      triggerType: ChatWorkflowTriggerValue
      conditionJson: string
      actionType: ChatWorkflowActionValue
      actionConfigJson: string
      isActive: boolean
    }
    diffJson: string
    auditAction: 'ai_workflow.toggled' | 'ai_workflow.updated'
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
) {
  await db.batch([
    db
      .update(aiWorkflows)
      .set({ ...params.patch, updatedAt: params.now })
      .where(
        and(
          eq(aiWorkflows.id, params.id),
          eq(aiWorkflows.workspaceId, params.workspaceId),
          isNull(aiWorkflows.deletedAt)
        )
      ),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'hitl',
      action: params.auditAction,
      entityType: 'ai_workflow',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      humanDiffJson: params.diffJson,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}

export async function softDeleteWorkflowBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    id: string
    displayName: string
    snapshotJson: string
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
) {
  const purgeAfter = computeTrashPurgeDate(params.now)
  await db.batch([
    db
      .update(aiWorkflows)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(aiWorkflows.id, params.id),
          eq(aiWorkflows.workspaceId, params.workspaceId),
          isNull(aiWorkflows.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'ai_workflow',
      entityId: params.id,
      displayName: params.displayName,
      snapshotJson: params.snapshotJson,
      deletedBy: params.actorId,
      deletedAt: params.now,
      purgeAfter
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: 'ai_workflow.soft_deleted',
      entityType: 'ai_workflow',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
