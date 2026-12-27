import 'server-only'
import { and, desc, eq, gte, inArray, isNull } from 'drizzle-orm'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { aiActionProposals, auditLogs, workspaceAiPolicies } from '@/server/db/schema'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { PROPOSAL_DECISION_REASON_LABELS, type ProposalDecisionReason } from '@/shared/enums'
import { learnRestockQuantityAdjustments } from './hitl-learning'
import { computeProposalOutcomes } from './hitl-outcomes'
import type { CollaborationReportDto } from './hitl.types'

const DAY_MS = 86_400_000

function computeMedian(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : Math.round(sorted[mid])
}

function countConsecutiveCleanRestockApprovals(
  proposals: ReadonlyArray<{
    actionType: string
    status: string
    proposedPayloadJson: string
    approvedPayloadJson: string | null
    decidedBy: string | null
  }>
): number {
  let streak = 0
  for (const row of proposals) {
    if (row.actionType !== 'po_issue' && row.actionType !== 'po_draft') continue
    if (row.status === 'rejected') break
    if (row.status === 'executed' && row.decidedBy !== null) {
      const unmodified =
        !row.approvedPayloadJson || row.approvedPayloadJson === row.proposedPayloadJson
      if (!unmodified) break
      streak += 1
    }
  }
  return streak
}

export async function getCollaborationReport(
  actor: AuthActor,
  bindings: RuntimeBindings,
  now = new Date()
): Promise<CollaborationReportDto> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const since = new Date(now.getTime() - 90 * DAY_MS)

  const [proposals, policyRows] = await Promise.all([
    db
      .select()
      .from(aiActionProposals)
      .where(
        and(
          eq(aiActionProposals.workspaceId, workspaceId),
          isNull(aiActionProposals.deletedAt),
          gte(aiActionProposals.createdAt, since),
          inArray(aiActionProposals.status, ['executed', 'rejected', 'dismissed'])
        )
      )
      .orderBy(desc(aiActionProposals.decidedAt))
      .limit(200),
    db
      .select({
        learningResetAt: workspaceAiPolicies.learningResetAt,
        autoRestockEnabled: workspaceAiPolicies.autoRestockEnabled
      })
      .from(workspaceAiPolicies)
      .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
      .limit(1)
  ])

  const policy = policyRows[0]
  const decided = proposals.filter((p) => p.status === 'executed' || p.status === 'rejected')
  const totalDecided = decided.length
  const executed = decided.filter((p) => p.status === 'executed')
  const modified = executed.filter(
    (p) => p.approvedPayloadJson && p.approvedPayloadJson !== p.proposedPayloadJson
  )
  const rejected = decided.filter((p) => p.status === 'rejected')

  const decisionMinutes = decided
    .filter((p) => p.decidedAt && p.decidedBy !== null)
    .map((p) => Math.max(1, (p.decidedAt!.getTime() - p.createdAt.getTime()) / 60_000))

  const reasonMap = new Map<ProposalDecisionReason, number>()
  for (const row of rejected) {
    if (!row.decisionReason) continue
    reasonMap.set(row.decisionReason, (reasonMap.get(row.decisionReason) ?? 0) + 1)
  }
  const topRejectReasons = [...reasonMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([reason, count]) => ({
      reason,
      label: PROPOSAL_DECISION_REASON_LABELS[reason],
      count
    }))

  const adjustments = learnRestockQuantityAdjustments(proposals, policy?.learningResetAt ?? null)
  const autoRestockStreak = countConsecutiveCleanRestockApprovals(decided)
  const outcomes = await computeProposalOutcomes(db, workspaceId, executed, now)

  return {
    totalDecided,
    approvedPercent: totalDecided > 0 ? Math.round((executed.length / totalDecided) * 100) : 0,
    modifiedPercent: totalDecided > 0 ? Math.round((modified.length / totalDecided) * 100) : 0,
    rejectedPercent: totalDecided > 0 ? Math.round((rejected.length / totalDecided) * 100) : 0,
    medianDecisionMinutes: computeMedian(decisionMinutes),
    topRejectReasons,
    learnedAdjustmentsCount: adjustments.size,
    autoRestockStreak,
    autoRestockOfferEligible: !policy?.autoRestockEnabled && autoRestockStreak >= 10,
    outcomes
  }
}

export async function resetWorkspaceLearning(
  actor: AuthActor,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ resetAt: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const now = new Date()
  await db.batch([
    db
      .update(workspaceAiPolicies)
      .set({ learningResetAt: now, updatedBy: actor.userId, updatedAt: now })
      .where(eq(workspaceAiPolicies.workspaceId, workspace.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: workspace.workspaceId,
      requestId: requestId ?? null,
      eventCategory: 'governance',
      action: 'ai_learning.reset',
      entityType: 'workspace_ai_policy',
      entityId: workspace.workspaceId,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      executionStatus: 'success',
      occurredAt: now
    })
  ])
  return { resetAt: now.toISOString() }
}
