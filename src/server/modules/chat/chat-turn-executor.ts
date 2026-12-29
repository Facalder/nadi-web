import 'server-only'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { parseJsonObjectSafe } from '@/server/modules/hitl/hitl-analyzer'
import type { ChatAttachmentInput } from '@/shared/chat-schemas'
import type { Permission } from '@/shared/permissions'
import { buildAccessArtifact } from './chat-access-artifact'
import { buildChatActionArtifacts, resolveAssistantReply } from './chat-actions'
import { loadChatStoreContext } from './chat-context'
import { buildRecordChangeArtifact } from './chat-record-artifact'
import { buildSalesArtifact } from './chat-sales-artifact'
import { buildStoreOperationArtifact } from './chat-store-artifact'
import { completeChatTurnBatch, failProcessingChatMessage } from './chat-turn.repository'
import { findPendingProposalByDedupe, listThreadMessagesWithProposals } from './chat.repository'
import type { ChatServiceDeps, ChatTraceStep, SendChatMessageResultDto } from './chat.types'

async function buildTurnArtifacts(
  resolved: Awaited<ReturnType<typeof resolveAssistantReply>>,
  ctx: Awaited<ReturnType<typeof loadChatStoreContext>>,
  scope: { db: AppDatabase; workspaceId: string; userId: string }
): Promise<ReturnType<typeof buildChatActionArtifacts>> {
  if (resolved.action?.kind === 'change_record') {
    return buildRecordChangeArtifact(resolved.action, ctx, scope.db, scope.workspaceId)
  }
  if (resolved.action?.kind === 'operate') {
    return buildStoreOperationArtifact(resolved.action, {
      ...scope,
      permissions: ctx.permissions
    })
  }
  if (resolved.action?.kind === 'manage_access') {
    return buildAccessArtifact(resolved.action, { ...scope, permissions: ctx.permissions })
  }
  if (resolved.action?.kind === 'sales_order') {
    return buildSalesArtifact(resolved.action, { ...scope, permissions: ctx.permissions })
  }
  return buildChatActionArtifacts(resolved.action, ctx, resolved.grounding)
}

const AWAITING_APPROVAL_NOTE = 'Ini masih saran dan belum dijalankan. Setujui dulu agar berlaku.'
const PROCESSING_FAILED_TEXT = 'Gagal menyiapkan jawaban asisten. Tekan Coba lagi untuk mengulang.'

type WorkspaceCtx = {
  workspaceId: string
  roleName: string
  roleSlug: string
  effectivePermissions: readonly Permission[]
}

function parsePayload(raw: string | null | undefined): Record<string, unknown> {
  return (raw ? parseJsonObjectSafe(raw) : null) ?? {}
}

async function reusePendingProposal(
  db: AppDatabase,
  workspaceId: string,
  artifacts: ReturnType<typeof buildChatActionArtifacts>
) {
  if (!artifacts.proposal) return null
  const pending = await findPendingProposalByDedupe(db, workspaceId, artifacts.proposal.dedupeKey)
  if (!pending) return null
  const { proposedPayloadJson, ...saved } = pending
  artifacts.proposal = {
    ...artifacts.proposal,
    ...saved,
    proposedPayload: parsePayload(proposedPayloadJson)
  }
  artifacts.extraNote = 'Saran yang sama masih menunggu persetujuanmu, jadi tidak saya buat ulang.'
  return pending
}

function formatTurnResult(params: {
  threadId: string
  threadTitle: string
  existingCreatedAt?: Date
  userMessageId: string
  storedUserContent: string
  assistantMessageId: string
  finalReply: string
  traces: ChatTraceStep[]
  followups: string[]
  artifacts: ReturnType<typeof buildChatActionArtifacts>
  now: Date
  completedAt: Date
}): SendChatMessageResultDto {
  const iso = params.now.toISOString()
  const proposal = params.artifacts.proposal
    ? {
        id: params.artifacts.proposal.id,
        actionType: params.artifacts.proposal.actionType,
        status: 'pending_approval' as const,
        title: params.artifacts.proposal.title,
        rationaleSummary: params.artifacts.proposal.rationaleSummary,
        estimatedImpactIdr: params.artifacts.proposal.estimatedImpactIdr,
        proposedPayload: params.artifacts.proposal.proposedPayload as Record<string, unknown>
      }
    : null
  return {
    thread: {
      id: params.threadId,
      title: params.threadTitle,
      createdAt: params.existingCreatedAt?.toISOString() ?? iso,
      updatedAt: params.completedAt.toISOString()
    },
    userMessage: {
      id: params.userMessageId,
      threadId: params.threadId,
      role: 'user',
      status: 'complete',
      content: params.storedUserContent,
      proposal: null,
      workflowId: null,
      traces: [],
      followups: [],
      createdAt: iso
    },
    assistantMessage: {
      id: params.assistantMessageId,
      threadId: params.threadId,
      role: 'assistant',
      status: 'complete',
      content: params.finalReply,
      proposal,
      workflowId: null,
      traces: params.traces,
      followups: params.followups,
      createdAt: new Date(params.now.getTime() + 1).toISOString()
    },
    suggestedWorkflow: params.artifacts.suggestedWorkflow ?? null
  }
}

export async function executeChatTurnWork(params: {
  db: AppDatabase
  bindings: RuntimeBindings
  actor: AuthActor
  workspace: WorkspaceCtx
  threadId: string
  threadTitle: string
  existingCreatedAt?: Date
  hasExistingThread: boolean
  userMessageId: string
  assistantMessageId: string
  cleanMessage: string
  storedUserContent: string
  attachments: ChatAttachmentInput[]
  deps?: ChatServiceDeps
  requestId?: string
  now: Date
}): Promise<SendChatMessageResultDto> {
  const { db, bindings, actor, workspace } = params
  try {
    const [ctx, priorRows] = await Promise.all([
      loadChatStoreContext(
        db,
        workspace.workspaceId,
        workspace.roleName,
        workspace.effectivePermissions,
        params.now
      ),
      params.hasExistingThread
        ? listThreadMessagesWithProposals(db, workspace.workspaceId, params.threadId)
        : Promise.resolve([])
    ])
    const priorMessages = priorRows.filter(
      (row) => row.id !== params.userMessageId && row.id !== params.assistantMessageId
    )
    const recentConversation = priorMessages
      .slice(-6)
      .map((row) => ({ role: row.role, content: row.content }))
    const lastPropRow = [...priorMessages].reverse().find((row) => row.proposalTitle)
    const lastProposalSummary = lastPropRow?.proposalTitle
      ? `${lastPropRow.proposalTitle} (${lastPropRow.proposalStatus ?? 'pending'}) ${lastPropRow.proposalPayloadJson?.slice(0, 400) ?? ''}`
      : null
    const resolved = await resolveAssistantReply(
      params.cleanMessage,
      workspace.roleName,
      ctx,
      bindings,
      params.deps,
      recentConversation,
      params.attachments,
      lastProposalSummary
    )
    const traces: ChatTraceStep[] = resolved.inScope
      ? [{ title: `Memeriksa data ${ctx.workspaceName}`, status: 'done' }, ...resolved.traces]
      : []
    const artifacts = await buildTurnArtifacts(resolved, ctx, {
      db,
      workspaceId: workspace.workspaceId,
      userId: actor.userId
    })
    const pending = await reusePendingProposal(db, workspace.workspaceId, artifacts)
    if (artifacts.proposal) {
      traces.push({ title: `Menyiapkan saran: ${artifacts.proposal.title}`, status: 'done' })
    }
    if (artifacts.suggestedWorkflow) {
      traces.push({
        title: `Menyiapkan draf pengingat: ${artifacts.suggestedWorkflow.name}`,
        status: 'done'
      })
    }
    const approvalNote = artifacts.proposal && !pending ? AWAITING_APPROVAL_NOTE : null
    const notes = resolved.inScope ? [resolved.actionNote, artifacts.extraNote, approvalNote] : []
    const finalReply = [artifacts.replyOverride ?? resolved.reply, ...notes]
      .filter(Boolean)
      .join('\n\n')
    const completedAt = new Date()
    await completeChatTurnBatch(db, {
      workspaceId: workspace.workspaceId,
      userId: actor.userId,
      actorRole: workspace.roleSlug,
      threadId: params.threadId,
      assistantMessageId: params.assistantMessageId,
      assistantContent: finalReply,
      modelId: resolved.modelId,
      inputTokens: resolved.inputTokens,
      outputTokens: resolved.outputTokens,
      traceJson: JSON.stringify(traces),
      followupsJson: JSON.stringify(resolved.followups),
      proposal: pending ? undefined : artifacts.proposal,
      linkedProposalId: pending?.id,
      requestId: params.requestId,
      now: completedAt
    })
    return formatTurnResult({
      threadId: params.threadId,
      threadTitle: params.threadTitle,
      existingCreatedAt: params.existingCreatedAt,
      userMessageId: params.userMessageId,
      storedUserContent: params.storedUserContent,
      assistantMessageId: params.assistantMessageId,
      finalReply,
      traces,
      followups: resolved.followups,
      artifacts,
      now: params.now,
      completedAt
    })
  } catch (error) {
    await failProcessingChatMessage(
      db,
      workspace.workspaceId,
      params.assistantMessageId,
      PROCESSING_FAILED_TEXT,
      new Date()
    )
    throw error
  }
}
