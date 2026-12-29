import 'server-only'
import { withTimeout } from '@/server/api/async-handler'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import { generateLlmText } from '@/server/llm/gateway'
import { getLogger } from '@/server/logging/logger'
import type { AiAgentTriggerType, AiReportPeriod } from '@/shared/enums'
import { parseLlmScanOutput } from './hitl-analyzer'
import { buildScanSystemPrompt, EMPTY_STORE_SYSTEM_PROMPT } from './hitl-model-output'
import {
  buildMaskedScanContextJson,
  computeContextDigest,
  type MaskedScanContext
} from './hitl-pii-redactor'
import type { loadWorkspaceScanInputs } from './hitl-scan-queries'
import type { AgentRunDto, GeneratedInsightDraft, HitlServiceDeps, InsightDto } from './hitl.types'

type ScanInputs = Awaited<ReturnType<typeof loadWorkspaceScanInputs>>

const MODEL_PRODUCT_LIMIT = 80

export function buildRunDto(options: {
  runId: string
  workspaceId: string
  triggerType: AiAgentTriggerType
  triggeredBy: string | null
  status: AgentRunDto['status']
  modelId?: string | null
  inputTokens?: number
  outputTokens?: number
  maskedContextDigest?: string | null
  errorCode?: string | null
  now: Date
}): AgentRunDto {
  const iso = options.now.toISOString()
  return {
    id: options.runId,
    workspaceId: options.workspaceId,
    triggerType: options.triggerType,
    triggeredBy: options.triggeredBy,
    status: options.status,
    modelId: options.modelId ?? null,
    inputTokens: options.inputTokens ?? 0,
    outputTokens: options.outputTokens ?? 0,
    maskedContextDigest: options.maskedContextDigest ?? null,
    errorCode: options.errorCode ?? null,
    startedAt: iso,
    completedAt: iso,
    createdAt: iso
  }
}

export async function hasAiDirtyFlag(
  bindings: RuntimeBindings,
  workspaceId: string
): Promise<boolean> {
  try {
    const val = await getCacheStore(bindings.CACHE_KV, bindings).get<{ dirtyAt: string }>(
      `ai:dirty:${workspaceId}`
    )
    return val !== null
  } catch {
    return false
  }
}

export async function clearAiDirtyFlag(
  bindings: RuntimeBindings,
  workspaceId: string
): Promise<void> {
  try {
    await getCacheStore(bindings.CACHE_KV, bindings).delete(`ai:dirty:${workspaceId}`)
  } catch (error) {
    getLogger().warn({ err: error, workspaceId }, 'Gagal menghapus flag ai:dirty')
  }
}

export function summarizeSales(rollups: ScanInputs['rollups'], weekStart: string) {
  const soldByProduct = new Map<string, number>()
  let revenue7dIdr = 0
  for (const row of rollups) {
    if (row.businessDate < weekStart) continue
    revenue7dIdr += row.netRevenueIdr
    soldByProduct.set(row.productId, (soldByProduct.get(row.productId) ?? 0) + row.unitsSold)
  }
  return { revenue7dIdr, soldByProduct }
}

export function sumExpenses(cashflows: ScanInputs['cashflows']): number {
  return cashflows.reduce(
    (sum, item) => (item.entryType === 'expense' ? sum + item.amountIdr : sum),
    0
  )
}

export function buildMaskedContext(
  inputs: ScanInputs,
  sales: ReturnType<typeof summarizeSales>,
  ownerPreferences?: MaskedScanContext['ownerPreferences']
): MaskedScanContext {
  const sold = (productId: string) => sales.soldByProduct.get(productId) ?? 0
  const finishedGoodCount = inputs.products.filter((p) => p.itemType === 'finished_good').length
  const rawMaterialCount = inputs.products.filter((p) => p.itemType === 'raw_material').length
  const salesDaysCount = new Set(inputs.rollups.map((row) => row.businessDate)).size
  return {
    workspaceName: inputs.workspace?.name ?? '',
    businessType: inputs.workspace?.businessType ?? 'coffee_shop',
    businessTypeLabel: inputs.workspace?.businessTypeLabel ?? null,
    timezone: inputs.workspace?.timezone ?? 'Asia/Jakarta',
    dataSummary: {
      finishedGoodCount,
      rawMaterialCount,
      recipeCount: inputs.recipeCount,
      supplierCount: inputs.supplierNames.length,
      categoryCount: inputs.categoryCount,
      salesDaysCount
    },
    products: [...inputs.products]
      .sort((a, b) => sold(b.id) - sold(a.id))
      .slice(0, MODEL_PRODUCT_LIMIT)
      .map((product) => ({ ...product, unitsSold7d: sold(product.id) })),
    revenue7dIdr: sales.revenue7dIdr,
    shiftVariances: inputs.shifts.map((shift) => ({
      varianceIdr: shift.varianceIdr ?? 0,
      openedAt: shift.openedAt.toISOString()
    })),
    maskedCustomers: inputs.customers,
    expenseSummaryIdr: sumExpenses(inputs.cashflows),
    ...(ownerPreferences && ownerPreferences.totalDecided > 0 ? { ownerPreferences } : {})
  }
}

export async function askModel(
  bindings: RuntimeBindings,
  context: MaskedScanContext,
  allowed: boolean,
  deps?: HitlServiceDeps,
  options?: { emptyStoreMode?: boolean }
) {
  const serialized = buildMaskedScanContextJson(context)
  const env = getServerEnv(bindings as unknown as Record<string, unknown>)
  const result = {
    modelId: 'deterministic-fallback',
    inputTokens: 0,
    outputTokens: 0,
    maskedContextDigest: await computeContextDigest(serialized),
    errorCode: null as string | null,
    findings: null as ReturnType<typeof parseLlmScanOutput>
  }
  const llmFn =
    deps?.generateLlm ?? (env.OPENROUTER_API_KEY.trim().length > 0 ? generateLlmText : null)
  if (!llmFn || !allowed) return result

  try {
    const output = await withTimeout(
      llmFn(
        {
          system: options?.emptyStoreMode
            ? EMPTY_STORE_SYSTEM_PROMPT
            : buildScanSystemPrompt(env.AI_MAX_PRICE_CHANGE_PERCENT),
          prompt: `Data toko:\n${serialized}`,
          maxOutputTokens: env.AI_MAX_OUTPUT_TOKENS
        },
        bindings as unknown as Record<string, unknown>
      ),
      env.AI_TIMEOUT_MS,
      'HITL proactive scan'
    )
    return {
      ...result,
      modelId: output.modelId,
      inputTokens: output.usage.inputTokens,
      outputTokens: output.usage.outputTokens,
      findings: parseLlmScanOutput(output.text)
    }
  } catch (error) {
    getLogger().warn({ err: error }, 'Model asisten gagal, memakai aturan biasa')
    return { ...result, modelId: env.AI_MODEL_ID, errorCode: 'LLM_UNAVAILABLE' }
  }
}

export async function finalizeScanPersistence(
  bindings: RuntimeBindings,
  workspaceId: string
): Promise<void> {
  await Promise.all([clearAiDirtyFlag(bindings, workspaceId)])
}

const SEVERITY_RANK = { critical: 3, warning: 2, info: 1 } as const

export function pickLatestInsightDto(
  insights: ReadonlyArray<GeneratedInsightDraft & { id: string }>,
  meta: { workspaceId: string; runId: string; reportPeriod: AiReportPeriod; now: Date }
): InsightDto | null {
  if (insights.length === 0) return null
  const top = [...insights].sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity])[0]
  return {
    id: top.id,
    workspaceId: meta.workspaceId,
    runId: meta.runId,
    reportPeriod: meta.reportPeriod,
    insightType: top.insightType,
    healthStatus: top.healthStatus,
    severity: top.severity,
    title: top.title,
    summaryText: top.summaryText,
    metrics: top.metrics,
    productId: top.productId ?? null,
    validUntil: new Date(meta.now.getTime() + 7 * 86_400_000).toISOString(),
    acknowledgedAt: null,
    acknowledgedBy: null,
    createdAt: meta.now.toISOString()
  }
}
