import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, eq, isNull, lt } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { aiActionProposals, aiAgentRuns, aiChatMessages } from '@/server/db/schema'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { computeProposalExpiryDate } from '@/server/api/module-helpers'

export const CHAT_STALE_TIMEOUT_MS = 90_000
export const CHAT_STALE_FAILED_TEXT =
  'Asisten butuh waktu terlalu lama dan terhenti. Tekan Coba lagi untuk mengulang.'

export async function failProcessingChatMessage(
  db: AppDatabase,
  workspaceId: string,
  assistantMessageId: string,
  content: string,
  now: Date
): Promise<void> {
  await db
    .update(aiChatMessages)
    .set({ status: 'failed', content, updatedAt: now })
    .where(
      and(
        eq(aiChatMessages.id, assistantMessageId),
        eq(aiChatMessages.workspaceId, workspaceId),
        eq(aiChatMessages.status, 'processing')
      )
    )
}

export async function markStaleProcessingMessagesFailed(
  db: AppDatabase,
  workspaceId: string,
  threadId: string,
  now: Date
): Promise<void> {
  await db
    .update(aiChatMessages)
    .set({ status: 'failed', content: CHAT_STALE_FAILED_TEXT, updatedAt: now })
    .where(
      and(
        eq(aiChatMessages.workspaceId, workspaceId),
        eq(aiChatMessages.threadId, threadId),
        eq(aiChatMessages.status, 'processing'),
        lt(aiChatMessages.createdAt, new Date(now.getTime() - CHAT_STALE_TIMEOUT_MS)),
        isNull(aiChatMessages.deletedAt)
      )
    )
}

export function buildProposalInsertStatements(
  db: AppDatabase,
  params: {
    workspaceId: string
    userId: string
    modelId: string
    inputTokens?: number
    outputTokens?: number
    proposal: GeneratedProposalDraft & { id: string }
    now: Date
  }
): BatchItem<'sqlite'>[] {
  const runId = crypto.randomUUID()
  const expiresAt = computeProposalExpiryDate(params.now)
  return [
    db.insert(aiAgentRuns).values({
      id: runId,
      workspaceId: params.workspaceId,
      triggerType: 'manual',
      triggeredBy: params.userId,
      status: 'completed',
      modelId: params.modelId,
      inputTokens: params.inputTokens ?? 0,
      outputTokens: params.outputTokens ?? 0,
      startedAt: params.now,
      completedAt: params.now,
      createdAt: params.now
    }),
    db
      .insert(aiActionProposals)
      .values({
        id: params.proposal.id,
        workspaceId: params.workspaceId,
        runId,
        riskTier: params.proposal.riskTier,
        actionType: params.proposal.actionType,
        status: 'pending_approval',
        dedupeKey: params.proposal.dedupeKey,
        title: params.proposal.title,
        rationaleSummary: params.proposal.rationaleSummary,
        maskedEvidenceRefsJson: JSON.stringify(params.proposal.maskedEvidenceRefs),
        estimatedImpactIdr: params.proposal.estimatedImpactIdr,
        proposedPayloadJson: JSON.stringify(params.proposal.proposedPayload),
        targetEntityType: params.proposal.targetEntityType ?? null,
        targetEntityId: params.proposal.targetEntityId ?? null,
        expectedTargetVersion: params.proposal.expectedTargetVersion ?? null,
        expiresAt,
        createdAt: params.now,
        updatedAt: params.now
      })
      .onConflictDoNothing()
  ]
}
