import 'server-only'
import type { LlmWebSearchResult } from '@/server/llm/types'
import { redactFreeTextPii } from '@/server/modules/hitl/hitl-pii-redactor'
import { parseCsvMatrix } from '@/server/modules/imports/imports-file-parser'
import type { ChatAttachmentInput } from '@/shared/chat-schemas'
import type { ChatStoreContext } from './chat-context'
import { summarizeOutlook } from './chat-forecast'

const PROMPT_PRODUCT_LIMIT = 40
const PROMPT_RAW_MATERIAL_LIMIT = 200
const PROMPT_SUPPLIER_LIMIT = 40
const PII_COLUMN_PATTERN =
  /(?:nama|name|pelanggan|customer|telepon|telp|phone|hp|wa|whatsapp|email|e-mail|alamat|address)/i

function maskCsvCell(value: string, isPiiColumn: boolean): string {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (isPiiColumn) return '[DATA_PRIBADI_MASKED]'
  return redactFreeTextPii(trimmed)
}

export function summarizeAttachments(attachments: readonly ChatAttachmentInput[]) {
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
      const piiColumnFlags = headers.map((header) => PII_COLUMN_PATTERN.test(header))
      const rows = matrix
        .slice(1, 26)
        .map((row) =>
          row.slice(0, 20).map((cell, idx) => maskCsvCell(cell ?? '', piiColumnFlags[idx] ?? false))
        )
      return {
        name: item.name,
        headers,
        totalRows: Math.max(0, matrix.length - 1),
        rows
      }
    })
  return { images, csvFiles }
}

function selectPromptProducts(
  products: ChatStoreContext['products'],
  topSellerIds: readonly string[],
  message: string
) {
  const lower = message.toLowerCase()
  const words = lower.split(/[^a-z0-9]+/).filter((word) => word.length >= 3)
  const sellers = new Set(topSellerIds)
  const score = (item: ChatStoreContext['products'][number]) => {
    const name = item.name.toLowerCase()
    if (lower.includes(name)) return 4
    if (words.some((word) => name.split(/\s+/).includes(word))) return 3
    if (item.stockQty <= item.minStockThreshold) return 2
    return sellers.has(item.id) ? 1 : 0
  }
  return [...products].sort((a, b) => score(b) - score(a)).slice(0, PROMPT_PRODUCT_LIMIT)
}

export function buildChatLlmPrompt(params: {
  roleName: string
  ctx: ChatStoreContext
  webResults: LlmWebSearchResult[]
  parsedAttachments: ReturnType<typeof summarizeAttachments>
  recentConversation: ReadonlyArray<{ role: 'user' | 'assistant'; content: string }>
  lastProposalSummary?: string | null
  cleanMessage: string
}): string {
  const {
    roleName,
    ctx,
    webResults,
    parsedAttachments,
    recentConversation,
    lastProposalSummary,
    cleanMessage
  } = params
  const rawMaterials = ctx.products
    .filter((p) => p.itemType === 'raw_material')
    .slice(0, PROMPT_RAW_MATERIAL_LIMIT)
    .map((p) => ({ name: p.name, unit: p.unit, costIdr: p.costPriceIdr, stockQty: p.stockQty }))
  return JSON.stringify({
    userRole: roleName,
    allowedPermissions: ctx.permissions,
    store: {
      name: ctx.workspaceName,
      businessLabel: ctx.businessLabel,
      revenueTodayIdr: ctx.revenueTodayIdr,
      revenue7dIdr: ctx.revenue7dIdr,
      transactionCountToday: ctx.transactionCountToday ?? null,
      expense7dIdr: ctx.expense7dIdr,
      hasOpenShift: ctx.hasOpenShift,
      productCount: ctx.products.length,
      products: selectPromptProducts(ctx.products, ctx.topSellerIds, cleanMessage).map((p) => ({
        name: p.name,
        itemType: p.itemType,
        priceIdr: p.sellPriceIdr,
        costIdr: p.costPriceIdr,
        stockQty: p.stockQty,
        unit: p.unit,
        hasRecipe: p.hasRecipe
      })),
      ...(rawMaterials.length > 0 ? { rawMaterials } : {}),
      suppliers: ctx.supplierNames.slice(0, PROMPT_SUPPLIER_LIMIT),
      roles: ctx.roleNames.slice(0, 15),
      customerCount: ctx.customerCount,
      upcomingEvents: ctx.upcomingEvents,
      pendingProposals: ctx.pendingProposals.map((p) => p.title),
      lowStockCount: ctx.products.filter((p) => p.stockQty <= p.minStockThreshold).length,
      ...(ctx.outlook ? { forecast: summarizeOutlook(ctx.outlook) } : {}),
      lowStock: ctx.products
        .filter((p) => p.stockQty <= p.minStockThreshold)
        .slice(0, 8)
        .map((p) => ({ name: p.name, stockQty: p.stockQty, unit: p.unit })),
      activePromos: ctx.activePromos.map((p) => p.name),
      rejectedMenus: ctx.rejectedMenus
    },
    ...(lastProposalSummary ? { lastProposalSummary } : {}),
    ...(webResults.length > 0 ? { webSearchResults: webResults } : {}),
    ...(parsedAttachments.csvFiles.length > 0
      ? { attachedCsvFiles: parsedAttachments.csvFiles }
      : {}),
    ...(parsedAttachments.images.length > 0
      ? { attachedImageNames: parsedAttachments.images.map((img) => img.name) }
      : {}),
    recentConversation: recentConversation.slice(-6).map((m) => ({
      role: m.role,
      content: redactFreeTextPii(m.content).slice(0, 500)
    })),
    message: redactFreeTextPii(cleanMessage)
  })
}
