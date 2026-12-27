import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { and, desc, eq, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  aiChatMessages,
  aiChatThreads,
  auditLogs,
  workspaceAiPolicies
} from '@/server/db/schema'
import type { GeneratedProposalDraft } from '@/server/modules/hitl/hitl.types'
import { APP_CONSTANTS } from '@/shared/constants'

type Batch = [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]]

export async function isWorkspaceKillSwitchActive(
  db: AppDatabase,
  workspaceId: string
): Promise<boolean> {
  const rows = await db
    .select({ killSwitchActive: workspaceAiPolicies.killSwitchActive })
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
    .limit(1)
  return rows[0]?.killSwitchActive === true
}

export async function listUserChatThreads(db: AppDatabase, workspaceId: string, userId: string) {
  return db
    .select({
      id: aiChatThreads.id,
      title: aiChatThreads.title,
      updatedAt: aiChatThreads.updatedAt,
      createdAt: aiChatThreads.createdAt
    })
    .from(aiChatThreads)
    .where(
      and(
        eq(aiChatThreads.workspaceId, workspaceId),
        eq(aiChatThreads.userId, userId),
        isNull(aiChatThreads.deletedAt)
      )
    )
    .orderBy(desc(aiChatThreads.updatedAt))
    .limit(20)
}

export async function findOwnedChatThread(
  db: AppDatabase,
  workspaceId: string,
  userId: string,
  threadId: string
) {
  const rows = await db
    .select({
      id: aiChatThreads.id,
      title: aiChatThreads.title,
      updatedAt: aiChatThreads.updatedAt,
      createdAt: aiChatThreads.createdAt
    })
    .from(aiChatThreads)
    .where(
      and(
        eq(aiChatThreads.id, threadId),
        eq(aiChatThreads.workspaceId, workspaceId),
        eq(aiChatThreads.userId, userId),
        isNull(aiChatThreads.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function listThreadMessagesWithProposals(
  db: AppDatabase,
  workspaceId: string,
  threadId: string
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
        isNull(aiChatMessages.deletedAt)
      )
    )
    .orderBy(desc(aiChatMessages.createdAt))
    .limit(60)
  return rows.reverse()
}

export async function findPendingProposalByDedupe(
  db: AppDatabase,
  workspaceId: string,
  dedupeKey: string
) {
  const rows = await db
    .select({
      id: aiActionProposals.id,
      actionType: aiActionProposals.actionType,
      title: aiActionProposals.title,
      rationaleSummary: aiActionProposals.rationaleSummary,
      estimatedImpactIdr: aiActionProposals.estimatedImpactIdr,
      proposedPayloadJson: aiActionProposals.proposedPayloadJson
    })
    .from(aiActionProposals)
    .where(
      and(
        eq(aiActionProposals.workspaceId, workspaceId),
        eq(aiActionProposals.dedupeKey, dedupeKey),
        eq(aiActionProposals.status, 'pending_approval'),
        isNull(aiActionProposals.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

function buildChatProposalStatements(
  db: AppDatabase,
  workspaceId: string,
  userId: string,
  modelId: string,
  proposal: GeneratedProposalDraft & { id: string },
  now: Date
): BatchItem<'sqlite'>[] {
  const runId = crypto.randomUUID()
  const expiresAt = new Date(now.getTime() + APP_CONSTANTS.PROPOSAL_TTL_HOURS * 3_600_000)
  return [
    db.insert(aiAgentRuns).values({
      id: runId,
      workspaceId,
      triggerType: 'manual',
      triggeredBy: userId,
      status: 'completed',
      modelId,
      startedAt: now,
      completedAt: now,
      createdAt: now
    }),
    db
      .insert(aiActionProposals)
      .values({
        id: proposal.id,
        workspaceId,
        runId,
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
        expiresAt,
        createdAt: now,
        updatedAt: now
      })
      .onConflictDoNothing()
  ]
}

export async function persistChatTurnBatch(
  db: AppDatabase,
  params: {
    workspaceId: string
    userId: string
    actorRole: string
    threadId: string
    isNewThread: boolean
    threadTitle: string
    userMessageId: string
    userContent: string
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
) {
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
          )
  ]

  if (params.proposal) {
    stmts.push(
      ...buildChatProposalStatements(
        db,
        params.workspaceId,
        params.userId,
        params.modelId,
        params.proposal,
        params.now
      )
    )
  }

  const assistantAt = new Date(params.now.getTime() + 1)
  stmts.push(
    db.insert(aiChatMessages).values({
      id: params.userMessageId,
      workspaceId: params.workspaceId,
      threadId: params.threadId,
      role: 'user',
      content: params.userContent,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(aiChatMessages).values({
      id: params.assistantMessageId,
      workspaceId: params.workspaceId,
      threadId: params.threadId,
      role: 'assistant',
      content: params.assistantContent,
      proposalId: params.linkedProposalId ?? params.proposal?.id ?? null,
      workflowId: null,
      traceJson: params.traceJson,
      followupsJson: params.followupsJson,
      createdAt: assistantAt,
      updatedAt: assistantAt
    }),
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
      occurredAt: assistantAt
    })
  )

  await db.batch(stmts as Batch)
}
