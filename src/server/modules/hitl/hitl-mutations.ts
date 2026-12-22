import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq, inArray } from 'drizzle-orm'
import { APP_CONSTANTS } from '@/shared/constants'
import type {
  AiAgentRunStatus,
  AiAgentTriggerType,
  AiProposalStatus,
  AiReportPeriod
} from '@/shared/enums'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  aiInsights,
  auditLogs,
  workspaceAiPolicies
} from '@/server/db/schema'
import type { GeneratedInsightDraft, GeneratedProposalDraft } from './hitl.types'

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

export async function persistSkippedOrHaltedRunBatch(
  db: AppDatabase,
  options: {
    runId: string
    workspaceId: string
    triggerType: AiAgentTriggerType
    triggeredBy: string | null
    status: Extract<AiAgentRunStatus, 'skipped_no_changes' | 'halted_kill_switch' | 'failed'>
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
          nextScheduledScanAt: options.nextScheduledScanAt,
          updatedAt: options.now
        })
        .where(eq(workspaceAiPolicies.workspaceId, options.workspaceId))
    )
  }

  await db.batch(statements as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]])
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
    insights: GeneratedInsightDraft[]
    proposals: GeneratedProposalDraft[]
    nextScheduledScanAt: Date
    now: Date
  }
) {
  const expiresAt = new Date(options.now.getTime() + APP_CONSTANTS.PROPOSAL_TTL_HOURS * 3_600_000)
  const validUntil = new Date(options.now.getTime() + 7 * 86_400_000)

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

  for (const insight of options.insights) {
    statements.push(
      db.insert(aiInsights).values({
        workspaceId: options.workspaceId,
        runId: options.runId,
        reportPeriod: options.reportPeriod,
        insightType: insight.insightType,
        healthStatus: insight.healthStatus,
        severity: insight.severity,
        title: insight.title,
        summaryText: insight.summaryText,
        metricsJson: JSON.stringify(insight.metrics),
        productId: insight.productId ?? null,
        validUntil,
        createdAt: options.now,
        updatedAt: options.now
      })
    )
  }

  for (const proposal of options.proposals) {
    const status: AiProposalStatus = proposal.riskTier === 1 ? 'draft' : 'pending_approval'
    statements.push(
      db.insert(aiActionProposals).values({
        workspaceId: options.workspaceId,
        runId: options.runId,
        riskTier: proposal.riskTier,
        actionType: proposal.actionType,
        status,
        dedupeKey: proposal.dedupeKey,
        title: proposal.title,
        rationaleSummary: proposal.rationaleSummary,
        maskedEvidenceRefsJson: JSON.stringify(proposal.maskedEvidenceRefs),
        estimatedImpactIdr: proposal.estimatedImpactIdr,
        proposedPayloadJson: JSON.stringify(proposal.proposedPayload),
        targetEntityType: proposal.targetEntityType ?? null,
        targetEntityId: proposal.targetEntityId ?? null,
        expectedTargetVersion: proposal.expectedTargetVersion ?? null,
        expiresAt: status === 'pending_approval' ? expiresAt : null,
        createdAt: options.now,
        updatedAt: options.now
      })
    )
  }

  await db.batch(statements as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]])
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
    expiresAt?: Date | null
    requestId?: string
    now: Date
  }
) {
  await db.batch([
    db
      .update(aiActionProposals)
      .set({
        status: options.nextStatus,
        decidedBy: options.actorId,
        decidedAt: options.now,
        decisionNote: options.decisionNote ?? null,
        expiresAt: options.expiresAt !== undefined ? options.expiresAt : undefined,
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
  await db.batch([
    db
      .update(aiActionProposals)
      .set({
        status: 'expired',
        updatedAt: now
      })
      .where(inArray(aiActionProposals.id, proposalIds))
  ])
}
