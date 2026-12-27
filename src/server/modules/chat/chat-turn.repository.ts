import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, asc, eq, gt, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  aiChatMessages,
  aiChatThreads,
  auditLogs
} from '@/server/db/schema'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { APP_CONSTANTS } from '@/shared/constants'

type Batch = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

export {
  CHAT_STALE_FAILED_TEXT,
  CHAT_STALE_TIMEOUT_MS,
  failProcessingChatMessage,
  markStaleProcessingMessagesFailed
} from './chat-turn-status.repository'

export async function findChatThreadOwnership(db: AppDatabase, threadId: string) {
  const rows = await db
    .select({
      id: aiChatThreads.id,
      workspaceId: aiChatThreads.workspaceId,
      userId: aiChatThreads.userId,
      title: aiChatThreads.title,
      createdAt: aiChatThreads.createdAt,
      updatedAt: aiChatThreads.updatedAt
    })
    .from(aiChatThreads)
    .where(and(eq(aiChatThreads.id, threadId), isNull(aiChatThreads.deletedAt)))
    .limit(1)
  return rows[0] ?? null
}

export async function findChatMessageOwnership(db: AppDatabase, messageId: string) {
  const rows = await db
    .select({
      id: aiChatMessages.id,
      workspaceId: aiChatMessages.workspaceId,
      threadId: aiChatMessages.threadId,
      role: aiChatMessages.role,
      status: aiChatMessages.status,
      content: aiChatMessages.content,
      createdAt: aiChatMessages.createdAt,
      threadUserId: aiChatThreads.userId,
      threadTitle: aiChatThreads.title,
      threadCreatedAt: aiChatThreads.createdAt,
      threadUpdatedAt: aiChatThreads.updatedAt
    })
    .from(aiChatMessages)
    .innerJoin(aiChatThreads, eq(aiChatThreads.id, aiChatMessages.threadId))
    .where(and(eq(aiChatMessages.id, messageId), isNull(aiChatMessages.deletedAt)))
    .limit(1)
  return rows[0] ?? null
}

export async function findPairedAssistantMessage(
  db: AppDatabase,
  workspaceId: string,
  threadId: string,
  afterDate: Date
) {
  const rows = await db
    .select({
      id: aiChatMessages.id,
      threadId: aiChatMessages.threadId,
      role: aiChatMessages.role,
      status: aiChatMessages.status,
      content: aiChatMessages.content,
      proposalId: aiChatMessages.proposalId,
      workflowId: aiChatMessages.workflowId,
      traceJson: aiChatMessages.traceJson,
      followupsJson: aiChatMessages.followupsJson,
      createdAt: aiChatMessages.createdAt,
      proposalActionType: aiActionProposals.actionType,
      proposalStatus: aiActionProposals.status,
      proposalTitle: aiActionProposals.title,
      proposalRationale: aiActionProposals.rationaleSummary,
      proposalImpactIdr: aiActionProposals.estimatedImpactIdr,
      proposalPayloadJson: aiActionProposals.proposedPayloadJson
    })
    .from(aiChatMessages)
    .leftJoin(
      aiActionProposals,
      and(eq(aiActionProposals.id, aiChatMessages.proposalId), isNull(aiActionProposals.deletedAt))
    )
    .where(
      and(
        eq(aiChatMessages.workspaceId, workspaceId),
        eq(aiChatMessages.threadId, threadId),
        eq(aiChatMessages.role, 'assistant'),
        gt(aiChatMessages.createdAt, afterDate),
        isNull(aiChatMessages.deletedAt)
      )
    )
    .orderBy(asc(aiChatMessages.createdAt))
    .limit(1)
  return rows[0] ?? null
}

export async function persistChatTurnPendingBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    userId: string
    threadId: string
    isNewThread: boolean
    threadTitle: string
    userMessageId: string
    userContent: string
    assistantMessageId: string
    now: Date
  }
) {
  const assistantAt = new Date(params.now.getTime() + 1)
  const stmts: BatchItem<'sqlite'>[] = [
    params.isNewThread
      ? db.insert(aiChatThreads).values({
          id: params.threadId,
          workspaceId: params.workspaceId,
          userId: params.userId,
          title: params.threadTitle,
          createdAt: params.now,
          updatedAt: params.now
        })
      : db
          .update(aiChatThreads)
          .set({ updatedAt: params.now })
          .where(
            and(
              eq(aiChatThreads.id, params.threadId),
              eq(aiChatThreads.workspaceId, params.workspaceId)
            )
          ),
    db.insert(aiChatMessages).values({
      id: params.userMessageId,
      workspaceId: params.workspaceId,
      threadId: params.threadId,
      role: 'user',
      status: 'complete',
      content: params.userContent,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(aiChatMessages).values({
      id: params.assistantMessageId,
      workspaceId: params.workspaceId,
      threadId: params.threadId,
      role: 'assistant',
      status: 'processing',
      content: '',
      proposalId: null,
      workflowId: null,
      traceJson: '[]',
      followupsJson: '[]',
      createdAt: assistantAt,
      updatedAt: assistantAt
    })
  ]
  await db.batch(stmts as Batch)
}

export async function completeChatTurnBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    userId: string
    actorRole: string
    threadId: string
    assistantMessageId: string
    assistantContent: string
    modelId: string
    traceJson: string
    followupsJson: string
    proposal?: GeneratedProposalDraft & { id: string }
    linkedProposalId?: string
    requestId?: string
    now: Date
  }
): Promise<boolean> {
  const current = await db
    .select({ status: aiChatMessages.status })
    .from(aiChatMessages)
    .where(
      and(
        eq(aiChatMessages.id, params.assistantMessageId),
        eq(aiChatMessages.workspaceId, params.workspaceId)
      )
    )
    .limit(1)
  if (current[0]?.status !== 'processing') {
    return false
  }

  const stmts: BatchItem<'sqlite'>[] = []
  if (params.proposal) {
    const runId = crypto.randomUUID()
    const expiresAt = new Date(params.now.getTime() + APP_CONSTANTS.PROPOSAL_TTL_HOURS * 3_600_000)
    stmts.push(
      db.insert(aiAgentRuns).values({
        id: runId,
        workspaceId: params.workspaceId,
        triggerType: 'manual',
        triggeredBy: params.userId,
        status: 'completed',
        modelId: params.modelId,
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
    )
  }

  stmts.push(
    db
      .update(aiChatMessages)
      .set({
        status: 'complete',
        content: params.assistantContent,
        proposalId: params.linkedProposalId ?? params.proposal?.id ?? null,
        traceJson: params.traceJson,
        followupsJson: params.followupsJson,
        updatedAt: params.now
      })
      .where(
        and(
          eq(aiChatMessages.id, params.assistantMessageId),
          eq(aiChatMessages.workspaceId, params.workspaceId),
          eq(aiChatMessages.status, 'processing')
        )
      ),
    db
      .update(aiChatThreads)
      .set({ updatedAt: params.now })
      .where(
        and(
          eq(aiChatThreads.id, params.threadId),
          eq(aiChatThreads.workspaceId, params.workspaceId)
        )
      ),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'hitl',
      action: 'ai_chat.replied',
      entityType: 'ai_chat_message',
      entityId: params.assistantMessageId,
      actorId: params.userId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  )

  await db.batch(stmts as Batch)
  return true
}
