import 'server-only'
import type { ChatAttachmentInput } from '@/shared/chat-schemas'
import { buildDeterministicChatReply, type ChatStoreContext } from './chat-context'
import { inferInventoryIntent } from './chat-inventory-intent'
import { inferFallbackAction, type ParsedChatAction } from './chat-intent'
import type { ChatGrounding } from './chat-supplier-artifacts'
import type { ChatTraceStep } from './chat.types'

export type ResolvedAssistantReply = {
  inScope: boolean
  reply: string
  followups: string[]
  action: ParsedChatAction | null
  actionNote: string | null
  grounding: ChatGrounding
  modelId: string
  inputTokens: number
  outputTokens: number
  traces: ChatTraceStep[]
}

export function buildFallbackAssistantReply(params: {
  cleanMessage: string
  ctx: ChatStoreContext
  recentConversation: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }>
  attachments: readonly ChatAttachmentInput[]
  grounding: ChatGrounding
  llmUnavailable: boolean
  aiGlobalPaused: boolean
  aiGlobalPauseReason: string | null
}): ResolvedAssistantReply {
  const inventory = inferInventoryIntent(params.cleanMessage, params.ctx, params.recentConversation)
  const fallbackAction = inferFallbackAction(params.cleanMessage) ?? inventory?.action ?? null
  const fallback = buildDeterministicChatReply(params.cleanMessage, params.ctx, {
    llmUnavailable: params.llmUnavailable,
    hasAction: Boolean(fallbackAction),
    attachmentNames: params.attachments.map((item) => item.name)
  })
  return {
    inScope: true,
    reply: inventory?.reply ?? fallback.reply,
    followups: inventory?.followups ?? fallback.followups,
    action: fallbackAction,
    actionNote: params.aiGlobalPaused
      ? params.aiGlobalPauseReason || 'Asisten AI sedang dijeda sementara oleh pengelola platform.'
      : null,
    grounding: params.grounding,
    modelId: params.aiGlobalPaused ? 'global-paused' : 'deterministic-fallback',
    inputTokens: 0,
    outputTokens: 0,
    traces: [
      fallback.matched
        ? { title: 'Menyiapkan jawaban cepat dari data toko', status: 'done' }
        : {
            title: params.aiGlobalPaused
              ? 'Asisten AI sedang dijeda sementara'
              : 'Layanan AI sedang sibuk, coba kirim ulang sebentar lagi',
            status: 'error'
          }
    ]
  }
}
