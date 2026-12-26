import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq, ne } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  aiInsights,
  auditLogs,
  workspaceAiPolicies
} from '@/server/db/schema'
import { APP_CONSTANTS } from '@/shared/constants'
import type {
  AiAgentRunStatus,
  AiAgentTriggerType,
  AiProposalStatus,
  AiReportPeriod
} from '@/shared/enums'
import type { GeneratedInsightDraft, GeneratedProposalDraft } from './hitl.types'

type Batch = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

export async function persistSkippedOrHaltedRunBatch(
  db: AppDatabase,
  options: {
    runId: string
    workspaceId: string
    triggerType: AiAgentTriggerType
    triggeredBy: string | null
    status: Extract<AiAgentRunStatus, 'skipped_no_changes' | 'halted_kill_switch'>
    errorCode?: string | null
    nextScheduledScanAt?: Date | null
    now: Date
  }
) {
  const statements: BatchItem<'sqlite'>[] = [
    db.insert(aiAgentRuns).values({
      id: options.runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      status: options.status,
      errorCode: options.errorCode ?? null,
      startedAt: options.now,
      completedAt: options.now,
      createdAt: options.now
    })
  ]

  if (options.nextScheduledScanAt) {
    statements.push(
      db
        .update(workspaceAiPolicies)
        .set({
          lastProactiveScanAt: options.now,
          nextScheduledScanAt: options.nextScheduledScanAt,
          updatedAt: options.now
        })
        .where(eq(workspaceAiPolicies.workspaceId, options.workspaceId))
    )
  }

  await db.batch(statements as Batch)
}

export async function persistScanResultBatch(
  db: AppDatabase,
  options: {
    runId: string
    workspaceId: string
    triggerType: AiAgentTriggerType
    triggeredBy: string | null
    actorRole: string | null
    requestId?: string
    reportPeriod: AiReportPeriod
    modelId: string
    inputTokens: number
    outputTokens: number
    maskedContextDigest: string
    errorCode: string | null
    insights: GeneratedInsightDraft[]
    proposals: Array<GeneratedProposalDraft & { id: string }>
    nextScheduledScanAt: Date
    now: Date
  }
) {
  const expiresAt = new Date(options.now.getTime() + APP_CONSTANTS.PROPOSAL_TTL_HOURS * 3_600_000)
  const validUntil = new Date(options.now.getTime() + 7 * 86_400_000)
  const stamps = { createdAt: options.now, updatedAt: options.now }

  const statements: BatchItem<'sqlite'>[] = [
    db.insert(aiAgentRuns).values({
      id: options.runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      status: 'completed',
      modelId: options.modelId,
      inputTokens: options.inputTokens,
      outputTokens: options.outputTokens,
      maskedContextDigest: options.maskedContextDigest,
      errorCode: options.errorCode,
      startedAt: options.now,
      completedAt: options.now,
      createdAt: options.now
    }),
    db
      .update(workspaceAiPolicies)
      .set({
        lastProactiveScanAt: options.now,
        nextScheduledScanAt: options.nextScheduledScanAt,
        updatedAt: options.now
      })
      .where(eq(workspaceAiPolicies.workspaceId, options.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: options.workspaceId,
      requestId: options.requestId ?? null,
      eventCategory: 'hitl',
      action: 'ai_scan.completed',
      entityType: 'ai_agent_run',
      entityId: options.runId,
      actorId: options.triggeredBy,
      actorRole: options.actorRole,
      executionStatus: 'success',
      occurredAt: options.now
    })
  ]

  for (const { id, metrics, productId, ...insight } of options.insights) {
    statements.push(
      db.insert(aiInsights).values({
        ...(id ? { id } : {}),
        ...insight,
        ...stamps,
        workspaceId: options.workspaceId,
        runId: options.runId,
        reportPeriod: options.reportPeriod,
        metricsJson: JSON.stringify(metrics),
        productId: productId ?? null,
        validUntil
      })
    )
  }

  for (const proposal of options.proposals) {
    statements.push(
      db
        .insert(aiActionProposals)
        .values({
          ...stamps,
          id: proposal.id,
          workspaceId: options.workspaceId,
          runId: options.runId,
          riskTier: proposal.riskTier,
          actionType: proposal.actionType,
          status: 'pending_approval',
          dedupeKey: proposal.dedupeKey,
          title: proposal.title,
          rationaleSummary: proposal.rationaleSummary,
          maskedEvidenceRefsJson: JSON.stringify(proposal.maskedEvidenceRefs),
          estimatedImpactIdr: proposal.estimatedImpactIdr,
          proposedPayloadJson: JSON.stringify(proposal.proposedPayload),
          targetEntityType: proposal.targetEntityType ?? null,
          targetEntityId: proposal.targetEntityId ?? null,
          expectedTargetVersion: proposal.expectedTargetVersion ?? null,
          expiresAt
        })
        .onConflictDoNothing()
    )
  }

  await db.batch(statements as Batch)
}

export async function findInsertedProposalIds(
  db: AppDatabase,
  workspaceId: string,
  runId: string
): Promise<Set<string>> {
  const rows = await db
    .select({ id: aiActionProposals.id })
    .from(aiActionProposals)
    .where(and(eq(aiActionProposals.workspaceId, workspaceId), eq(aiActionProposals.runId, runId)))
  return new Set(rows.map((row) => row.id))
}

export function buildProposalStatusGuard(db: AppDatabase, workspaceId: string, proposalId: string) {
  return db.insert(aiActionProposals).select(
    db
      .select()
      .from(aiActionProposals)
      .where(
        and(
          eq(aiActionProposals.id, proposalId),
          eq(aiActionProposals.workspaceId, workspaceId),
          ne(aiActionProposals.status, 'pending_approval')
        )
      )
  )
}

export async function updateProposalStatusBatch(
  db: AppDatabase,
  options: {
    workspaceId: string
    proposalId: string
    nextStatus: AiProposalStatus
    action: string
    actorId: string
    actorRole: string
    decisionNote?: string | null
    requestId?: string
    now: Date
  }
) {
  await db.batch([
    buildProposalStatusGuard(db, options.workspaceId, options.proposalId),
    db
      .update(aiActionProposals)
      .set({
        status: options.nextStatus,
        decidedBy: options.actorId,
        decidedAt: options.now,
        decisionNote: options.decisionNote ?? null,
        updatedAt: options.now
      })
      .where(
        and(
          eq(aiActionProposals.workspaceId, options.workspaceId),
          eq(aiActionProposals.id, options.proposalId)
        )
      ),
    db.insert(auditLogs).values({
      workspaceId: options.workspaceId,
      requestId: options.requestId ?? null,
      eventCategory: 'hitl',
      action: options.action,
      entityType: 'ai_action_proposal',
      entityId: options.proposalId,
      actorId: options.actorId,
      actorRole: options.actorRole,
      executionStatus: options.nextStatus,
      occurredAt: options.now
    })
  ])
}

export async function expireProposalsBatch(db: AppDatabase, proposalIds: string[], now: Date) {
  if (proposalIds.length === 0) {
    return
  }
  await db
    .update(aiActionProposals)
    .set({ status: 'expired', updatedAt: now })
    .where(
      and(
        inIds(aiActionProposals.id, proposalIds),
        eq(aiActionProposals.status, 'pending_approval')
      )
    )
}

export async function rescheduleWorkspaceScan(
  db: AppDatabase,
  workspaceId: string,
  nextScheduledScanAt: Date,
  now: Date
) {
  await db
    .update(workspaceAiPolicies)
    .set({ lastProactiveScanAt: now, nextScheduledScanAt, updatedAt: now })
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
}
