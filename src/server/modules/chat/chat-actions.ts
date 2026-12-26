import 'server-only'
import { withTimeout } from '@/server/api/async-handler'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { generateLlmText } from '@/server/llm/gateway'
import type { LlmGenerateTextInput, LlmWebSearchResult } from '@/server/llm/types'
import { searchWebGrounding } from '@/server/llm/web-search'
import { getLogger } from '@/server/logging/logger'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { findSupplierLeads } from '@/server/modules/catalog/catalog-discovery.service'
import type { ChatAttachmentInput } from '@/shared/chat-schemas'
import { buildChatActionArtifacts } from './chat-artifacts'
import { buildDeterministicChatReply, type ChatStoreContext } from './chat-context'
import {
  CHAT_SYSTEM_PROMPT,
  inferFallbackAction,
  parseChatLlmReply,
  shouldEnableChatWebSearch,
  type ParsedChatAction,
  type ParsedChatReply
} from './chat-intent'
import { buildChatLlmPrompt, summarizeAttachments } from './chat-prompt'
import type { ChatGrounding } from './chat-supplier-artifacts'
import type { ChatServiceDeps, ChatTraceStep } from './chat.types'

export {
  buildChatActionArtifacts,
  CHAT_SYSTEM_PROMPT,
  inferFallbackAction,
  parseChatLlmReply,
  shouldEnableChatWebSearch,
  type ParsedChatAction
}

const CHAT_OUTPUT_TOKENS = 3000
const INVALID_ACTION_NOTE =
  'Saran belum bisa saya siapkan karena rinciannya belum lengkap. Coba sebutkan nama, jumlah, atau harganya.'

type LlmFn = typeof generateLlmText

type ModelAnswer = {
  parsed: ParsedChatReply
  modelId: string
  usedWebSearch: boolean
}

async function callModel(
  llmFn: LlmFn,
  request: LlmGenerateTextInput,
  envRecord: Record<string, unknown>,
  timeoutMs: number
) {
  const output = await withTimeout(llmFn(request, envRecord), timeoutMs, 'Assistant chat')
  const parsed = parseChatLlmReply(output.text)
  const problem =
    output.finishReason === 'length'
      ? 'jawaban terpotong, ringkas lagi'
      : parsed
        ? parsed.actionError
        : 'balasan bukan JSON yang valid'
  return { output, parsed, problem }
}

async function askAssistant(
  llmFn: LlmFn,
  request: LlmGenerateTextInput,
  envRecord: Record<string, unknown>,
  timeoutMs: number
): Promise<ModelAnswer | null> {
  const startedAt = Date.now()
  let best = await callModel(llmFn, request, envRecord, timeoutMs)
  if (best.problem && Date.now() - startedAt < timeoutMs / 2) {
    const prompt = `${request.prompt}\n\nBalasan sebelumnya bermasalah (${best.problem}). Balas ulang dengan JSON valid sesuai bentuk yang diminta.`
    try {
      const retry = await callModel(llmFn, { ...request, prompt }, envRecord, timeoutMs)
      if (retry.parsed && (!retry.problem || !best.parsed)) best = retry
    } catch (error) {
      getLogger().warn({ err: error }, 'Percobaan ulang jawaban asisten gagal')
    }
  }
  if (!best.parsed) return null
  return {
    parsed: best.parsed,
    modelId: best.output.modelId,
    usedWebSearch: Boolean(best.output.usedWebSearch)
  }
}

function buildTraces(attachmentCount: number, usedSearch: boolean): ChatTraceStep[] {
  const traces: ChatTraceStep[] = []
  if (attachmentCount > 0) {
    traces.push({ title: `Membaca lampiran (${attachmentCount} berkas)`, status: 'done' })
  }
  if (usedSearch) {
    traces.push({ title: 'Mencari referensi di web', status: 'done' })
    traces.push({ title: 'Menyusun rekomendasi untuk tokomu', status: 'done' })
  } else {
    traces.push({ title: 'Menyiapkan jawaban dari data toko', status: 'done' })
  }
  return traces
}

export async function resolveAssistantReply(
  cleanMessage: string,
  roleName: string,
  ctx: ChatStoreContext,
  bindings: RuntimeBindings,
  deps?: ChatServiceDeps,
  recentConversation: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }> = [],
  attachments: readonly ChatAttachmentInput[] = [],
  localSources: readonly LlmWebSearchResult[] = []
): Promise<{
  reply: string
  followups: string[]
  action: ParsedChatAction | null
  actionNote: string | null
  grounding: ChatGrounding
  modelId: string
  traces: ChatTraceStep[]
}> {
  const envRecord = bindings as unknown as Record<string, unknown>
  const env = getServerEnv(envRecord)
  const llmFn =
    deps?.generateLlm ?? (env.OPENROUTER_API_KEY.trim().length > 0 ? generateLlmText : null)
  const searchFn = deps?.searchWeb ?? searchWebGrounding
  const wantsWebSearch = env.AI_WEB_SEARCH_ENABLED && shouldEnableChatWebSearch(cleanMessage)
  const parsedAttachments = summarizeAttachments(attachments)
  const grounding: ChatGrounding = { userText: cleanMessage, sources: [], modelSearched: false }
  let llmFailed = false

  if (llmFn) {
    try {
      const searched = wantsWebSearch
        ? await searchFn(
            `${redactFreeTextPii(cleanMessage)} ${ctx.businessLabel} Indonesia`,
            envRecord
          )
        : []
      const webResults = [...localSources, ...searched]
      const prompt = buildChatLlmPrompt({
        roleName,
        ctx,
        webResults,
        parsedAttachments,
        recentConversation,
        cleanMessage
      })
      const images = parsedAttachments.images.map(({ dataUrl, mimeType }) => ({
        dataUrl,
        mimeType
      }))
      const answer = await askAssistant(
        llmFn,
        {
          system: CHAT_SYSTEM_PROMPT,
          prompt,
          maxOutputTokens: CHAT_OUTPUT_TOKENS,
          enableWebSearch: wantsWebSearch && searched.length === 0,
          ...(images.length > 0 ? { images } : {})
        },
        envRecord,
        env.AI_TIMEOUT_MS
      )
      if (answer) {
        return {
          reply: answer.parsed.reply,
          followups: answer.parsed.followups,
          action: answer.parsed.action,
          actionNote: answer.parsed.actionError ? INVALID_ACTION_NOTE : null,
          grounding: { ...grounding, sources: webResults, modelSearched: answer.usedWebSearch },
          modelId: answer.modelId,
          traces: buildTraces(attachments.length, webResults.length > 0 || answer.usedWebSearch)
        }
      }
      llmFailed = true
    } catch (error) {
      llmFailed = true
      getLogger().warn({ err: error }, 'Chat LLM gagal, memakai jawaban aturan toko')
    }
  }

  const fallbackAction = inferFallbackAction(cleanMessage)
  const fallback = buildDeterministicChatReply(cleanMessage, ctx, {
    llmUnavailable: llmFailed || !llmFn,
    hasAction: Boolean(fallbackAction),
    attachmentNames: attachments.map((item) => item.name)
  })
  return {
    reply: fallback.reply,
    followups: fallback.followups,
    action: fallbackAction,
    actionNote: null,
    grounding,
    modelId: 'deterministic-fallback',
    traces: [
      fallback.matched
        ? { title: 'Menyiapkan jawaban cepat dari data toko', status: 'done' }
        : { title: 'Layanan AI sedang sibuk, coba kirim ulang sebentar lagi', status: 'error' }
    ]
  }
}

export async function askWithLocalData(
  actor: AuthActor,
  roleName: string,
  ctx: ChatStoreContext,
  bindings: RuntimeBindings,
  turn: {
    cleanMessage: string
    recentConversation: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }>
    attachments: readonly ChatAttachmentInput[]
  },
  deps?: ChatServiceDeps
) {
  const leads = await findSupplierLeads(
    actor,
    turn.cleanMessage,
    ctx.products,
    bindings,
    deps?.discovery
  )
  const resolved = await resolveAssistantReply(
    turn.cleanMessage,
    roleName,
    ctx,
    bindings,
    deps,
    turn.recentConversation,
    turn.attachments,
    leads.sources
  )
  return { resolved, leadNote: leads.note }
}
