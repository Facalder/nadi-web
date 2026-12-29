import 'server-only'
import { withTimeout } from '@/server/api/async-handler'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { generateLlmText } from '@/server/llm/gateway'
import type { LlmGenerateTextInput } from '@/server/llm/types'
import { searchWebGrounding } from '@/server/llm/web-search'
import { getLogger } from '@/server/logging/logger'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import { getEffectivePlatformControls } from '@/server/modules/platform/platform.service'
import type { ChatAttachmentInput } from '@/shared/chat-schemas'
import { buildChatActionArtifacts } from './chat-artifacts'
import type { ChatStoreContext } from './chat-context'
import { mergeInventoryIntent } from './chat-inventory-intent'
import {
  buildChatSystemPrompt,
  buildOutOfScopeReply,
  CHAT_SYSTEM_PROMPT,
  inferFallbackAction,
  isMenuCreationRequest,
  parseChatLlmReply,
  shouldEnableChatWebSearch,
  type ParsedChatAction,
  type ParsedChatReply
} from './chat-intent'
import { buildChatLlmPrompt, summarizeAttachments } from './chat-prompt'
import { buildFallbackAssistantReply, type ResolvedAssistantReply } from './chat-reply-fallback'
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

const INVALID_ACTION_NOTE =
  'Saran belum bisa saya siapkan karena rinciannya belum lengkap. Coba sebutkan nama, jumlah, atau harganya.'

function findMissingBatchItems(
  action: Extract<ParsedChatAction, { kind: 'catalog_batch' }>
): string[] {
  const requested = action.requestedItems ?? []
  if (requested.length === 0) return []
  const produced = [
    ...(action.addMenus ?? []).map((m) => m.name),
    ...(action.addIngredients ?? []).map((i) => i.name),
    ...(action.updates ?? []).map((u) => u.productName),
    ...(action.archives ?? []).map((a) => a.productName),
    ...(action.deletes ?? []).map((d) => d.productName)
  ].map((s) => s.trim().toLowerCase())
  return requested.filter((req) => {
    const lower = req.trim().toLowerCase()
    return !produced.some((p) => p === lower || p.includes(lower) || lower.includes(p))
  })
}

function mergeCatalogBatches(
  base: Extract<ParsedChatAction, { kind: 'catalog_batch' }>,
  extra: Extract<ParsedChatAction, { kind: 'catalog_batch' }>
): Extract<ParsedChatAction, { kind: 'catalog_batch' }> {
  return {
    kind: 'catalog_batch',
    requestedItems: base.requestedItems,
    addIngredients: [...(base.addIngredients ?? []), ...(extra.addIngredients ?? [])].slice(0, 30),
    addMenus: [...(base.addMenus ?? []), ...(extra.addMenus ?? [])].slice(0, 10),
    updates: [...(base.updates ?? []), ...(extra.updates ?? [])].slice(0, 30),
    archives: [...(base.archives ?? []), ...(extra.archives ?? [])].slice(0, 30),
    deletes: [...(base.deletes ?? []), ...(extra.deletes ?? [])].slice(0, 30)
  }
}

type LlmFn = typeof generateLlmText

type ModelAnswer = {
  parsed: ParsedChatReply
  modelId: string
  usedWebSearch: boolean
  inputTokens: number
  outputTokens: number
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
  let totalInput = best.output.usage.inputTokens
  let totalOutput = best.output.usage.outputTokens
  if (best.problem && Date.now() - startedAt < timeoutMs / 2) {
    const prompt = `${request.prompt}\n\nBalasan sebelumnya bermasalah (${best.problem}). Balas ulang dengan JSON valid sesuai bentuk yang diminta.`
    try {
      const retry = await callModel(llmFn, { ...request, prompt }, envRecord, timeoutMs)
      totalInput += retry.output.usage.inputTokens
      totalOutput += retry.output.usage.outputTokens
      if (retry.parsed && (!retry.problem || !best.parsed)) best = retry
    } catch (error) {
      getLogger().warn({ err: error }, 'Percobaan ulang jawaban asisten gagal')
    }
  }
  if (!best.parsed) return null
  let finalParsed = best.parsed
  if (finalParsed.action?.kind === 'catalog_batch' && Date.now() - startedAt < timeoutMs * 0.6) {
    const missing = findMissingBatchItems(finalParsed.action)
    if (missing.length > 0) {
      const followupPrompt = `${request.prompt}\n\nItem berikut belum masuk ke catalog_batch: ${missing.join(', ')}. Kembalikan JSON catalog_batch HANYA untuk item yang belum masuk tersebut.`
      try {
        const extra = await callModel(
          llmFn,
          { ...request, prompt: followupPrompt },
          envRecord,
          Math.max(5_000, timeoutMs - (Date.now() - startedAt))
        )
        totalInput += extra.output.usage.inputTokens
        totalOutput += extra.output.usage.outputTokens
        if (extra.parsed?.action?.kind === 'catalog_batch') {
          finalParsed = {
            ...finalParsed,
            action: mergeCatalogBatches(finalParsed.action, extra.parsed.action)
          }
        }
      } catch (error) {
        getLogger().warn({ err: error }, 'Permintaan ulang item batch yang kurang gagal')
      }
    }
  }
  return {
    parsed: finalParsed,
    modelId: best.output.modelId,
    usedWebSearch: Boolean(best.output.usedWebSearch),
    inputTokens: totalInput,
    outputTokens: totalOutput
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
  lastProposalSummary?: string | null
): Promise<ResolvedAssistantReply> {
  const envRecord = bindings as unknown as Record<string, unknown>
  const env = getServerEnv(envRecord)
  const controls = await getEffectivePlatformControls(bindings)
  const llmFn = controls.aiGlobalPaused
    ? null
    : (deps?.generateLlm ?? (env.OPENROUTER_API_KEY.trim().length > 0 ? generateLlmText : null))
  const searchFn = deps?.searchWeb ?? searchWebGrounding
  const wantsWebSearch =
    !controls.aiGlobalPaused && env.AI_WEB_SEARCH_ENABLED && shouldEnableChatWebSearch(cleanMessage)
  const parsedAttachments = summarizeAttachments(attachments)
  const grounding: ChatGrounding = { userText: cleanMessage, sources: [], modelSearched: false }
  let llmFailed = false

  if (llmFn) {
    try {
      const webResults = wantsWebSearch
        ? await searchFn(
            `${isMenuCreationRequest(cleanMessage) ? 'pemasok distributor bahan baku ' : ''}${redactFreeTextPii(cleanMessage)} ${ctx.businessLabel} Indonesia`,
            envRecord
          )
        : []
      const prompt = buildChatLlmPrompt({
        roleName,
        ctx,
        webResults,
        parsedAttachments,
        recentConversation,
        lastProposalSummary,
        cleanMessage
      })
      const images = parsedAttachments.images.map(({ dataUrl, mimeType }) => ({
        dataUrl,
        mimeType
      }))
      const answer = await askAssistant(
        llmFn,
        {
          system: buildChatSystemPrompt(env.AI_MAX_PRICE_CHANGE_PERCENT),
          prompt,
          maxOutputTokens: isMenuCreationRequest(cleanMessage)
            ? env.AI_BATCH_OUTPUT_TOKENS
            : env.AI_MAX_OUTPUT_TOKENS,
          enableWebSearch: wantsWebSearch && webResults.length === 0,
          ...(images.length > 0 ? { images } : {})
        },
        envRecord,
        env.AI_TIMEOUT_MS
      )
      if (answer) {
        const merged = mergeInventoryIntent(answer.parsed, cleanMessage, ctx, recentConversation)
        if (!merged.inScope) {
          const refused = buildOutOfScopeReply(ctx.workspaceName)
          return {
            inScope: false,
            reply: refused.reply,
            followups: refused.followups,
            action: null,
            actionNote: null,
            grounding,
            modelId: answer.modelId,
            inputTokens: answer.inputTokens,
            outputTokens: answer.outputTokens,
            traces: []
          }
        }
        return {
          inScope: true,
          reply: merged.reply,
          followups: merged.followups,
          action: merged.action,
          actionNote: merged.actionError ? INVALID_ACTION_NOTE : null,
          grounding: { ...grounding, sources: webResults, modelSearched: answer.usedWebSearch },
          modelId: answer.modelId,
          inputTokens: answer.inputTokens,
          outputTokens: answer.outputTokens,
          traces: buildTraces(attachments.length, webResults.length > 0 || answer.usedWebSearch)
        }
      }
      llmFailed = true
    } catch (error) {
      llmFailed = true
      getLogger().warn({ err: error }, 'Chat LLM gagal, memakai jawaban aturan toko')
    }
  }

  return buildFallbackAssistantReply({
    cleanMessage,
    ctx,
    recentConversation,
    attachments,
    grounding,
    llmUnavailable: llmFailed || !llmFn,
    aiGlobalPaused: controls.aiGlobalPaused,
    aiGlobalPauseReason: controls.aiGlobalPauseReason
  })
}
