import 'server-only'
import { withTimeout } from '@/server/api/async-handler'
import { bumpModuleCache } from '@/server/api/module-helpers'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { generateLlmText } from '@/server/llm/gateway'
import { getLogger } from '@/server/logging/logger'
import type { AiAgentTriggerType } from '@/shared/enums'
import { buildDeterministicScanFindings, parseLlmScanOutput } from './hitl-analyzer'
import { persistSkippedOrHaltedRunBatch } from './hitl-mutations'
import {
  buildMaskedScanContextJson,
  computeContextDigest,
  type MaskedScanContext
} from './hitl-pii-redactor'
import type { loadWorkspaceScanInputs } from './hitl-scan-queries'
import type { AgentRunDto, HitlServiceDeps, ScanResultDto } from './hitl.types'

type ScanInputs = Awaited<ReturnType<typeof loadWorkspaceScanInputs>>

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

export function buildMaskedContext(inputs: ScanInputs): MaskedScanContext {
  const expenseSummaryIdr = inputs.cashflows.reduce(
    (sum, item) => (item.entryType === 'expense' ? sum + item.amountIdr : sum),
    0
  )
  return {
    workspaceName: inputs.workspace?.name ?? '',
    businessType: inputs.workspace?.businessType ?? 'retail',
    timezone: inputs.workspace?.timezone ?? 'Asia/Jakarta',
    products: inputs.products,
    suppliers: inputs.suppliers,
    recentRollups: inputs.rollups,
    forecasts: inputs.forecasts,
    shiftVariances: inputs.shifts.map((s) => ({
      id: s.id,
      varianceIdr: s.varianceIdr ?? 0,
      openedAt: s.openedAt.toISOString()
    })),
    maskedCustomers: inputs.customers.map((c) => ({
      maskCode: c.maskCode,
      segmentTag: c.segmentTag,
      totalOrdersCount: c.totalOrdersCount,
      totalSpentIdr: c.totalSpentIdr
    })),
    expenseSummaryIdr
  }
}

export async function executeLlmOrFallback(
  db: AppDatabase,
  bindings: RuntimeBindings,
  maskedContext: MaskedScanContext,
  options: {
    runId: string
    workspaceId: string
    triggerType: AiAgentTriggerType
    triggeredBy: string | null
    throwOnBlocked?: boolean
    now: Date
  },
  deps?: HitlServiceDeps
): Promise<
  | {
      ok: true
      modelId: string
      inputTokens: number
      outputTokens: number
      maskedContextDigest: string
      findings: ReturnType<typeof buildDeterministicScanFindings>
    }
  | { ok: false; earlyResult: ScanResultDto }
> {
  const serializedContext = buildMaskedScanContextJson(maskedContext)
  const maskedContextDigest = await computeContextDigest(serializedContext)
  const env = getServerEnv(bindings as unknown as Record<string, unknown>)

  let modelId = 'deterministic-fallback'
  let inputTokens = 0
  let outputTokens = 0
  let findings = buildDeterministicScanFindings(maskedContext)

  const llmFn =
    deps?.generateLlm ?? (env.AI_GATEWAY_API_KEY.trim().length > 0 ? generateLlmText : null)
  if (!llmFn) {
    return { ok: true, modelId, inputTokens, outputTokens, maskedContextDigest, findings }
  }

  try {
    const llmOutput = await withTimeout(
      llmFn(
        {
          system:
            'Kamu adalah asisten operasi UMKM Nadi. Analisis data teranonimisasi berikut dan balas JSON valid { "insights": [...], "proposals": [...] }. Tulis nominal rupiah seperti Rp1.245.000, tanpa spasi setelah Rp.',
          prompt: `Analisis ringkasan toko berikut:\n${serializedContext}`
        },
        bindings as unknown as Record<string, unknown>
      ),
      env.AI_TIMEOUT_MS,
      'HITL proactive scan'
    )
    modelId = llmOutput.modelId
    inputTokens = llmOutput.usage.inputTokens
    outputTokens = llmOutput.usage.outputTokens
    const parsed = parseLlmScanOutput(llmOutput.text)
    if (parsed && (parsed.insights.length > 0 || parsed.proposals.length > 0)) {
      findings = parsed
    }
    return { ok: true, modelId, inputTokens, outputTokens, maskedContextDigest, findings }
  } catch (error) {
    await persistSkippedOrHaltedRunBatch(db, {
      runId: options.runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      status: 'failed',
      errorCode: error instanceof Error ? error.name : 'LLM_SCAN_FAILED',
      now: options.now
    })
    if (options.throwOnBlocked) {
      throw error
    }
    return {
      ok: false,
      earlyResult: {
        run: buildRunDto({
          runId: options.runId,
          workspaceId: options.workspaceId,
          triggerType: options.triggerType,
          triggeredBy: options.triggeredBy,
          status: 'failed',
          errorCode: error instanceof Error ? error.name : 'LLM_SCAN_FAILED',
          now: options.now
        }),
        insightsCreated: 0,
        proposalsCreated: 0,
        approvalsCreated: 0,
        proposalsSkippedDedupe: 0,
        autoSnoozed: false
      }
    }
  }
}

export async function finalizeScanPersistence(
  bindings: RuntimeBindings,
  workspaceId: string
): Promise<void> {
  await Promise.all([clearAiDirtyFlag(bindings, workspaceId), bumpModuleCache('hitl', bindings)])
}
