import 'server-only'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { parseJsonObjectSafe } from '@/server/modules/hitl/hitl-analyzer'
import { buildChatActionArtifacts, resolveAssistantReply } from './chat-actions'
import { loadChatStoreContext } from './chat-context'
import {
  findOwnedChatThread,
  findPendingProposalByDedupe,
  isWorkspaceKillSwitchActive,
  listThreadMessagesWithProposals,
  listUserChatThreads,
  persistChatTurnBatch
} from './chat.repository'
import type {
  ChatMessageDto,
  ChatServiceDeps,
  ChatThreadDto,
  ChatTraceStep,
  SendChatMessageInput,
  SendChatMessageResultDto
} from './chat.types'

const AWAITING_APPROVAL_NOTE = 'Ini masih saran dan belum dijalankan. Setujui dulu agar berlaku.'

export {
  createWorkflow,
  deleteWorkflow,
  listWorkflows,
  runWorkflowNow,
  updateWorkflow
} from './chat-workflows.service'

function parseJsonArray<T>(raw: string): T[] {
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

function parsePayload(raw: string | null | undefined): Record<string, unknown> {
  return (raw ? parseJsonObjectSafe(raw) : null) ?? {}
}

function mapThread(row: {
  id: string
  title: string
  updatedAt: Date
  createdAt: Date
}): ChatThreadDto {
  return {
    id: row.id,
    title: row.title,
    updatedAt: row.updatedAt.toISOString(),
    createdAt: row.createdAt.toISOString()
  }
}

export async function listChatThreads(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<ChatThreadDto[]> {
  const workspace = requireActiveWorkspace(actor)
  const rows = await listUserChatThreads(requireDb(bindings), workspace.workspaceId, actor.userId)
  return rows.map(mapThread)
}

export async function getThreadMessages(
  actor: AuthActor,
  threadId: string,
  bindings: RuntimeBindings
): Promise<ChatMessageDto[]> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const thread = await findOwnedChatThread(db, workspace.workspaceId, actor.userId, threadId)
  if (!thread) {
    throw new NotFoundError('Obrolan tidak ditemukan')
  }
  const rows = await listThreadMessagesWithProposals(db, workspace.workspaceId, threadId)
  return rows.map((row) => ({
    id: row.id,
    threadId: row.threadId,
    role: row.role,
    content: row.content,
    proposal:
      row.proposalId && row.proposalActionType && row.proposalStatus && row.proposalTitle
        ? {
            id: row.proposalId,
            actionType: row.proposalActionType,
            status: row.proposalStatus,
            title: row.proposalTitle,
            rationaleSummary: row.proposalRationale ?? '',
            estimatedImpactIdr: row.proposalImpactIdr ?? 0,
            proposedPayload: parsePayload(row.proposalPayloadJson)
          }
        : null,
    workflowId: row.workflowId,
    traces: parseJsonArray<ChatTraceStep>(row.traceJson),
    followups: parseJsonArray<string>(row.followupsJson),
    createdAt: row.createdAt.toISOString()
  }))
}

function buildSendChatResult(params: {
  threadId: string
  threadTitle: string
  existingCreatedAt?: Date
  userMessageId: string
  cleanMessage: string
  assistantMessageId: string
  finalReply: string
  traces: ChatTraceStep[]
  followups: string[]
  artifacts: ReturnType<typeof buildChatActionArtifacts>
  now: Date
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
      updatedAt: iso
    },
    userMessage: {
      id: params.userMessageId,
      threadId: params.threadId,
      role: 'user',
      content: params.cleanMessage,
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

async function reusePendingProposal(
  db: ReturnType<typeof requireDb>,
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

export async function sendChatMessage(
  actor: AuthActor,
  input: SendChatMessageInput,
  bindings: RuntimeBindings,
  deps?: ChatServiceDeps,
  requestId?: string
): Promise<SendChatMessageResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (await isWorkspaceKillSwitchActive(db, workspace.workspaceId)) {
    throw new ConflictError(
      'Asisten sedang dijeda sementara oleh pemilik toko',
      'KILL_SWITCH_ACTIVE'
    )
  }
  const now = new Date()

  const existingThread = input.threadId
    ? await findOwnedChatThread(db, workspace.workspaceId, actor.userId, input.threadId)
    : null
  const isNewThread = !existingThread
  const threadId = existingThread?.id ?? crypto.randomUUID()
  const cleanMessage = input.message.trim()
  const threadTitle = existingThread?.title ?? cleanMessage.slice(0, 60)

  const [ctx, priorRows] = await Promise.all([
    loadChatStoreContext(
      db,
      workspace.workspaceId,
      workspace.roleName,
      workspace.effectivePermissions,
      now
    ),
    existingThread
      ? listThreadMessagesWithProposals(db, workspace.workspaceId, existingThread.id)
      : Promise.resolve([])
  ])
  const recentConversation = priorRows.slice(-6).map((row) => ({
    role: row.role,
    content: row.content
  }))
  const attachments = input.attachments ?? []
  const storedUserContent =
    attachments.length > 0
      ? `${cleanMessage}\n\n[Lampiran: ${attachments.map((item) => item.name).join(', ')}]`
      : cleanMessage
  const resolved = await resolveAssistantReply(
    cleanMessage,
    workspace.roleName,
    ctx,
    bindings,
    deps,
    recentConversation,
    attachments
  )
  const traces: ChatTraceStep[] = resolved.inScope
    ? [{ title: `Memeriksa data ${ctx.workspaceName}`, status: 'done' }, ...resolved.traces]
    : []
  const artifacts = buildChatActionArtifacts(resolved.action, ctx, resolved.grounding)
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

  const userMessageId = crypto.randomUUID()
  const assistantMessageId = crypto.randomUUID()
  await persistChatTurnBatch(db, {
    workspaceId: workspace.workspaceId,
    userId: actor.userId,
    actorRole: workspace.roleSlug,
    threadId,
    isNewThread,
    threadTitle,
    userMessageId,
    userContent: storedUserContent,
    assistantMessageId,
    assistantContent: finalReply,
    modelId: resolved.modelId,
    traceJson: JSON.stringify(traces),
    followupsJson: JSON.stringify(resolved.followups),
    proposal: pending ? undefined : artifacts.proposal,
    linkedProposalId: pending?.id,
    requestId,
    now
  })

  return buildSendChatResult({
    threadId,
    threadTitle,
    existingCreatedAt: existingThread?.createdAt,
    userMessageId,
    cleanMessage: storedUserContent,
    assistantMessageId,
    finalReply,
    traces,
    followups: resolved.followups,
    artifacts,
    now
  })
}
