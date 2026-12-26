import 'server-only'
import { withTimeout } from '@/server/api/async-handler'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { generateLlmText } from '@/server/llm/gateway'
import { searchWebGrounding } from '@/server/llm/web-search'
import { getLogger } from '@/server/logging/logger'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import { parseCsvMatrix } from '@/server/modules/imports/imports-file-parser'
import type { ChatAttachmentInput } from '@/shared/chat-schemas'
import { buildChatActionArtifacts } from './chat-artifacts'
import { buildDeterministicChatReply, type ChatStoreContext } from './chat-context'
import {
  CHAT_SYSTEM_PROMPT,
  inferFallbackAction,
  parseChatLlmReply,
  shouldEnableChatWebSearch,
  type ParsedChatAction
} from './chat-intent'
import type { ChatServiceDeps, ChatTraceStep } from './chat.types'

export {
  buildChatActionArtifacts,
  CHAT_SYSTEM_PROMPT,
  inferFallbackAction,
  parseChatLlmReply,
  shouldEnableChatWebSearch,
  type ParsedChatAction
}

function summarizeAttachments(attachments: readonly ChatAttachmentInput[]) {
  const images = attachments
    .filter(
      (item): item is Extract<ChatAttachmentInput, { kind: 'image' }> => item.kind === 'image'
    )
    .map((item) => ({ name: item.name, dataUrl: item.dataUrl, mimeType: item.mimeType }))
  const csvFiles = attachments
    .filter((item): item is Extract<ChatAttachmentInput, { kind: 'csv' }> => item.kind === 'csv')
    .map((item) => {
      const matrix = parseCsvMatrix(item.content)
      const headers = (matrix[0] ?? []).slice(0, 20)
      const rows = matrix.slice(1, 26).map((row) => row.slice(0, 20))
      return {
        name: item.name,
        headers,
        totalRows: Math.max(0, matrix.length - 1),
        rows
      }
    })
  return { images, csvFiles }
}

function buildChatLlmPrompt(params: {
  roleName: string
  ctx: ChatStoreContext
  webResults: Awaited<ReturnType<typeof searchWebGrounding>>
  parsedAttachments: ReturnType<typeof summarizeAttachments>
  recentConversation: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }>
  cleanMessage: string
}): string {
  const { roleName, ctx, webResults, parsedAttachments, recentConversation, cleanMessage } = params
  return JSON.stringify({
    userRole: roleName,
    allowedPermissions: ctx.permissions,
    store: {
      name: ctx.workspaceName,
      businessLabel: ctx.businessLabel,
      revenueTodayIdr: ctx.revenueTodayIdr,
      revenue7dIdr: ctx.revenue7dIdr,
      expense7dIdr: ctx.expense7dIdr,
      hasOpenShift: ctx.hasOpenShift,
      productCount: ctx.products.length,
      products: ctx.products.slice(0, 15).map((p) => ({
        name: p.name,
        priceIdr: p.sellPriceIdr,
        stockQty: p.stockQty,
        unit: p.unit
      })),
      suppliers: ctx.supplierNames.slice(0, 15),
      roles: ctx.roleNames.slice(0, 15),
      customerCount: ctx.customerCount,
      upcomingEvents: ctx.upcomingEvents,
      pendingProposals: ctx.pendingProposals.map((p) => p.title),
      lowStock: ctx.products
        .filter((p) => p.stockQty <= p.minStockThreshold)
        .slice(0, 8)
        .map((p) => ({ name: p.name, stockQty: p.stockQty, unit: p.unit })),
      activePromos: ctx.activePromos.map((p) => p.name)
    },
    ...(webResults.length > 0 ? { webSearchResults: webResults } : {}),
    ...(parsedAttachments.csvFiles.length > 0
      ? { attachedCsvFiles: parsedAttachments.csvFiles }
      : {}),
    ...(parsedAttachments.images.length > 0
      ? { attachedImageNames: parsedAttachments.images.map((img) => img.name) }
      : {}),
    recentConversation: recentConversation.slice(-6).map((m) => ({
      role: m.role,
      content: redactFreeTextPii(m.content).slice(0, 400)
    })),
    message: redactFreeTextPii(cleanMessage)
  })
}

export async function resolveAssistantReply(
  cleanMessage: string,
  roleName: string,
  ctx: ChatStoreContext,
  bindings: RuntimeBindings,
  deps?: ChatServiceDeps,
  recentConversation: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }> = [],
  attachments: readonly ChatAttachmentInput[] = []
): Promise<{
  reply: string
  followups: string[]
  action: ParsedChatAction | null
  modelId: string
  traces: ChatTraceStep[]
}> {
  const env = getServerEnv(bindings as unknown as Record<string, unknown>)
  const llmFn =
    deps?.generateLlm ?? (env.OPENROUTER_API_KEY.trim().length > 0 ? generateLlmText : null)
  const searchFn = deps?.searchWeb ?? searchWebGrounding
  const wantsWebSearch = env.AI_WEB_SEARCH_ENABLED && shouldEnableChatWebSearch(cleanMessage)
  const fallbackAction = inferFallbackAction(cleanMessage)
  const parsedAttachments = summarizeAttachments(attachments)
  let llmFailed = false

  if (llmFn) {
    try {
      const envRecord = bindings as unknown as Record<string, unknown>
      const webResults = wantsWebSearch
        ? await searchFn(`${cleanMessage} ${ctx.businessLabel} Indonesia`, envRecord)
        : []
      const prompt = buildChatLlmPrompt({
        roleName,
        ctx,
        webResults,
        parsedAttachments,
        recentConversation,
        cleanMessage
      })
      const output = await withTimeout(
        llmFn(
          {
            system: CHAT_SYSTEM_PROMPT,
            prompt,
            maxOutputTokens: 1100,
            enableWebSearch: wantsWebSearch && webResults.length === 0,
            ...(parsedAttachments.images.length > 0
              ? {
                  images: parsedAttachments.images.map((img) => ({
                    dataUrl: img.dataUrl,
                    mimeType: img.mimeType
                  }))
                }
              : {})
          },
          envRecord
        ),
        env.AI_TIMEOUT_MS,
        'Assistant chat'
      )
      const parsed = parseChatLlmReply(output.text)
      if (parsed) {
        const usedSearch = webResults.length > 0 || Boolean(output.usedWebSearch)
        const stepTraces: ChatTraceStep[] = []
        if (attachments.length > 0) {
          stepTraces.push({
            title: `Membaca lampiran (${attachments.length} berkas)`,
            status: 'done'
          })
        }
        if (usedSearch) {
          stepTraces.push({ title: 'Mencari referensi di web', status: 'done' })
          stepTraces.push({ title: 'Menyusun rekomendasi untuk tokomu', status: 'done' })
        } else {
          stepTraces.push({ title: 'Menyiapkan jawaban dari data toko', status: 'done' })
        }
        return {
          reply: parsed.reply,
          followups: parsed.followups,
          action: parsed.action ?? fallbackAction,
          modelId: output.modelId,
          traces: stepTraces
        }
      }
      llmFailed = true
    } catch (error) {
      llmFailed = true
      getLogger().warn({ err: error }, 'Chat LLM gagal, memakai jawaban aturan toko')
    }
  }

  const fallback = buildDeterministicChatReply(cleanMessage, ctx, {
    llmUnavailable: llmFailed || !llmFn,
    hasAction: Boolean(fallbackAction),
    attachmentNames: attachments.map((item) => item.name)
  })
  return {
    reply: fallback.reply,
    followups: fallback.followups,
    action: fallbackAction,
    modelId: 'deterministic-fallback',
    traces: [
      fallback.matched
        ? { title: 'Menyiapkan jawaban cepat dari data toko', status: 'done' }
        : { title: 'Layanan AI sedang sibuk, coba kirim ulang sebentar lagi', status: 'error' }
    ]
  }
}
