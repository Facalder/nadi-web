import 'server-only'
import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { parseJsonObjectSafe } from '@/server/modules/hitl/hitl-analyzer'
import { executeChatTurnWork } from './chat-turn-executor'
import {
  findChatMessageOwnership,
  findChatThreadOwnership,
  findPairedAssistantMessage,
  markStaleProcessingMessagesFailed,
  persistChatTurnPendingBatch
} from './chat-turn.repository'
import {
  findOwnedChatThread,
  isWorkspaceKillSwitchActive,
  listThreadMessagesWithProposals,
  listUserChatThreads
} from './chat.repository'
import type {
  ChatMessageDto,
  ChatMessageStatus,
  ChatServiceDeps,
  ChatThreadDto,
  ChatTraceStep,
  SendChatMessageInput,
  SendChatMessageResultDto
} from './chat.types'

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

function mapMessageRow(row: {
  id: string
  threadId: string
  role: 'user' | 'assistant'
  status: ChatMessageStatus
  content: string
  proposalId: string | null
  workflowId: string | null
  traceJson: string
  followupsJson: string
  createdAt: Date
  proposalActionType: ChatMessageDto['proposal'] extends infer P
    ? P extends { actionType: infer A }
      ? A | null
      : never
    : never
  proposalStatus: ChatMessageDto['proposal'] extends infer P
    ? P extends { status: infer S }
      ? S | null
      : never
    : never
  proposalTitle: string | null
  proposalRationale: string | null
  proposalImpactIdr: number | null
  proposalPayloadJson: string | null
}): ChatMessageDto {
  return {
    id: row.id,
    threadId: row.threadId,
    role: row.role,
    status: row.status,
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
  await markStaleProcessingMessagesFailed(db, workspace.workspaceId, threadId, new Date())
  const rows = await listThreadMessagesWithProposals(db, workspace.workspaceId, threadId)
  return rows.map(mapMessageRow)
}

async function resolveIdempotentReplay(
  db: ReturnType<typeof requireDb>,
  workspaceId: string,
  userId: string,
  clientMessageId: string
): Promise<SendChatMessageResultDto | null> {
  const existing = await findChatMessageOwnership(db, clientMessageId)
  if (!existing) return null
  if (existing.workspaceId !== workspaceId || existing.threadUserId !== userId) {
    throw new ForbiddenError('ID pesan milik pengguna atau toko lain')
  }
  const paired = await findPairedAssistantMessage(
    db,
    workspaceId,
    existing.threadId,
    existing.createdAt
  )
  const assistantMessage: ChatMessageDto = paired
    ? mapMessageRow(paired)
    : {
        id: crypto.randomUUID(),
        threadId: existing.threadId,
        role: 'assistant',
        status: 'processing',
        content: '',
        proposal: null,
        workflowId: null,
        traces: [],
        followups: [],
        createdAt: new Date(existing.createdAt.getTime() + 1).toISOString()
      }
  return {
    thread: {
      id: existing.threadId,
      title: existing.threadTitle,
      createdAt: existing.threadCreatedAt.toISOString(),
      updatedAt: existing.threadUpdatedAt.toISOString()
    },
    userMessage: {
      id: existing.id,
      threadId: existing.threadId,
      role: 'user',
      status: 'complete',
      content: existing.content,
      proposal: null,
      workflowId: null,
      traces: [],
      followups: [],
      createdAt: existing.createdAt.toISOString()
    },
    assistantMessage,
    suggestedWorkflow: null
  }
}

export async function sendChatMessage(
  actor: AuthActor,
  input: SendChatMessageInput,
  bindings: RuntimeBindings,
  deps?: ChatServiceDeps,
  requestId?: string,
  waitUntil?: (promise: Promise<unknown>) => void
): Promise<SendChatMessageResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (await isWorkspaceKillSwitchActive(db, workspace.workspaceId)) {
    throw new ConflictError(
      'Asisten sedang dijeda sementara oleh pemilik toko',
      'KILL_SWITCH_ACTIVE'
    )
  }

  if (input.clientMessageId) {
    const replay = await resolveIdempotentReplay(
      db,
      workspace.workspaceId,
      actor.userId,
      input.clientMessageId
    )
    if (replay) return replay
  }

  const now = new Date()
  const existingThread = input.threadId ? await findChatThreadOwnership(db, input.threadId) : null
  if (
    existingThread &&
    (existingThread.workspaceId !== workspace.workspaceId || existingThread.userId !== actor.userId)
  ) {
    throw new ForbiddenError('Obrolan ini milik pengguna atau toko lain')
  }

  const isNewThread = !existingThread
  const threadId = existingThread?.id ?? input.threadId ?? crypto.randomUUID()
  const cleanMessage = input.message.trim()
  const threadTitle = existingThread?.title ?? cleanMessage.slice(0, 60)
  const attachments = input.attachments ?? []
  const storedUserContent =
    attachments.length > 0
      ? `${cleanMessage}\n\n[Lampiran: ${attachments.map((item) => item.name).join(', ')}]`
      : cleanMessage

  const userMessageId = input.clientMessageId ?? crypto.randomUUID()
  const assistantMessageId = crypto.randomUUID()
  await persistChatTurnPendingBatch(db, {
    workspaceId: workspace.workspaceId,
    userId: actor.userId,
    threadId,
    isNewThread,
    threadTitle,
    userMessageId,
    userContent: storedUserContent,
    assistantMessageId,
    now
  })

  const workPromise = executeChatTurnWork({
    db,
    bindings,
    actor,
    workspace,
    threadId,
    threadTitle,
    existingCreatedAt: existingThread?.createdAt,
    hasExistingThread: Boolean(existingThread),
    userMessageId,
    assistantMessageId,
    cleanMessage,
    storedUserContent,
    attachments,
    deps,
    requestId,
    now
  })
  if (waitUntil) {
    waitUntil(workPromise.catch(() => undefined))
  }
  return workPromise
}
