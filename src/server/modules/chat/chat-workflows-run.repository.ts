import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  aiWorkflows,
  auditLogs,
  notifications
} from '@/server/db/schema'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { computeProposalExpiryDate } from '@/server/api/module-helpers'
import type { Permission } from '@/shared/permissions'

type Batch = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

export async function recordWorkflowRunBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    workflowId: string
    workflowName: string
    summary: string
    notificationId: string | null
    recipientUserId?: string | null
    permissionScope?: Permission
    proposals?: readonly GeneratedProposalDraft[]
    severity?: 'info' | 'warning' | 'critical'
    actorId: string | null
    actorRole: string
    requestId?: string
    now: Date
  }
) {
  const statements: BatchItem<'sqlite'>[] = [
    db
      .update(aiWorkflows)
      .set({ lastRunAt: params.now, updatedAt: params.now })
      .where(
        and(eq(aiWorkflows.id, params.workflowId), eq(aiWorkflows.workspaceId, params.workspaceId))
      ),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'hitl',
      action: 'ai_workflow.executed',
      entityType: 'ai_workflow',
      entityId: params.workflowId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ]

  if (params.proposals && params.proposals.length > 0) {
    const runId = crypto.randomUUID()
    const expiresAt = computeProposalExpiryDate(params.now)
    statements.push(
      db.insert(aiAgentRuns).values({
        id: runId,
        workspaceId: params.workspaceId,
        triggerType: params.actorId ? 'manual' : 'proactive_scan',
        triggeredBy: params.actorId,
        status: 'completed',
        modelId: 'deterministic-fallback',
        startedAt: params.now,
        completedAt: params.now,
        createdAt: params.now
      })
    )
    for (const draft of params.proposals) {
      statements.push(
        db
          .insert(aiActionProposals)
          .values({
            id: crypto.randomUUID(),
            workspaceId: params.workspaceId,
            runId,
            riskTier: draft.riskTier,
            actionType: draft.actionType,
            status: 'pending_approval',
            dedupeKey: draft.dedupeKey,
            title: draft.title,
            rationaleSummary: draft.rationaleSummary,
            maskedEvidenceRefsJson: JSON.stringify(draft.maskedEvidenceRefs),
            estimatedImpactIdr: draft.estimatedImpactIdr,
            proposedPayloadJson: JSON.stringify(draft.proposedPayload),
            targetEntityType: draft.targetEntityType ?? null,
            targetEntityId: draft.targetEntityId ?? null,
            expectedTargetVersion: draft.expectedTargetVersion ?? null,
            expiresAt,
            createdAt: params.now,
            updatedAt: params.now
          })
          .onConflictDoNothing()
      )
    }
  }

  if (params.notificationId) {
    statements.push(
      db.insert(notifications).values({
        id: params.notificationId,
        workspaceId: params.workspaceId,
        recipientUserId: params.recipientUserId ?? null,
        permissionScope: params.permissionScope ?? 'ai:read',
        category: 'ai_approval',
        severity: params.severity ?? 'info',
        eventKey: 'ai.workflow.executed',
        sourceModule: 'chat',
        title: `Alur otomatis: ${params.workflowName}`,
        body: params.summary.slice(0, 400),
        entityType: 'ai_workflow',
        entityId: params.workflowId,
        createdAt: params.now
      })
    )
  }

  await db.batch(statements as Batch)
}
