import 'server-only'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { generateWorkspaceForecastCore } from '@/server/modules/forecast/forecast.service'
import type { AiAgentTriggerType, AiReportPeriod } from '@/shared/enums'
import { persistScanResultBatch, persistSkippedOrHaltedRunBatch } from './hitl-mutations'
import { computeAutoSnoozeState } from './hitl-pii-redactor'
import { findActiveDedupeKeys, loadWorkspaceScanInputs } from './hitl-scan-queries'
import {
  buildMaskedContext,
  buildRunDto,
  executeLlmOrFallback,
  finalizeScanPersistence,
  hasAiDirtyFlag
} from './hitl-scan-helpers'
import type { HitlServiceDeps, ScanResultDto } from './hitl.types'

type ScanInputs = Awaited<ReturnType<typeof loadWorkspaceScanInputs>>

async function evaluateSkipConditions(
  db: AppDatabase,
  bindings: RuntimeBindings,
  inputs: ScanInputs,
  options: {
    runId: string
    workspaceId: string
    triggerType: AiAgentTriggerType
    triggeredBy: string | null
    force?: boolean
    throwOnBlocked?: boolean
    now: Date
  }
): Promise<ScanResultDto | null> {
  const nextScheduledScanAt = new Date(
    options.now.getTime() + (inputs.policy?.scanIntervalHours ?? 24) * 3_600_000
  )
  if (inputs.policy?.killSwitchActive) {
    await persistSkippedOrHaltedRunBatch(db, {
      runId: options.runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      status: 'halted_kill_switch',
      errorCode: 'KILL_SWITCH_ACTIVE',
      now: options.now
    })
    if (options.throwOnBlocked) {
      throw new ConflictError('Kill switch AI aktif, pemindaian dihentikan', 'KILL_SWITCH_ACTIVE')
    }
    return {
      run: buildRunDto({
        ...options,
        status: 'halted_kill_switch',
        errorCode: 'KILL_SWITCH_ACTIVE'
      }),
      insightsCreated: 0,
      proposalsCreated: 0,
      approvalsCreated: 0,
      proposalsSkippedDedupe: 0,
      autoSnoozed: false
    }
  }

  const lastActivityAt =
    inputs.recentProposals
      .map((p) => p.decidedAt)
      .filter((d): d is Date => d !== null)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null

  const autoSnoozed = computeAutoSnoozeState({
    triggerType: options.triggerType,
    recentProposalStatuses: inputs.recentProposals.map((p) => p.status),
    lastActivityAt,
    now: options.now
  })

  if (autoSnoozed && !options.force) {
    await persistSkippedOrHaltedRunBatch(db, {
      runId: options.runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      status: 'skipped_no_changes',
      errorCode: 'AUTO_SNOOZED',
      nextScheduledScanAt,
      now: options.now
    })
    return {
      run: buildRunDto({
        ...options,
        status: 'skipped_no_changes',
        errorCode: 'AUTO_SNOOZED'
      }),
      insightsCreated: 0,
      proposalsCreated: 0,
      approvalsCreated: 0,
      proposalsSkippedDedupe: 0,
      autoSnoozed: true
    }
  }

  const dirtyFlag = await hasAiDirtyFlag(bindings, options.workspaceId)
  const lastScanMs = inputs.policy?.lastProactiveScanAt?.getTime() ?? 0
  const lastMutMs = inputs.policy?.lastDataMutatedAt?.getTime() ?? 0
  const hasLowStock = inputs.products.some((p) => p.stockQty <= p.minStockThreshold)
  if (!options.force && !dirtyFlag && lastScanMs > 0 && lastMutMs <= lastScanMs && !hasLowStock) {
    await persistSkippedOrHaltedRunBatch(db, {
      runId: options.runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      status: 'skipped_no_changes',
      nextScheduledScanAt,
      now: options.now
    })
    return {
      run: buildRunDto({ ...options, status: 'skipped_no_changes' }),
      insightsCreated: 0,
      proposalsCreated: 0,
      approvalsCreated: 0,
      proposalsSkippedDedupe: 0,
      autoSnoozed: false
    }
  }
  return null
}

export async function runWorkspaceScanCore(
  db: AppDatabase,
  bindings: RuntimeBindings,
  options: {
    workspaceId: string
    triggerType: AiAgentTriggerType
    reportPeriod?: AiReportPeriod
    triggeredBy: string | null
    actorRole: string | null
    force?: boolean
    throwOnBlocked?: boolean
    requestId?: string
    now?: Date
  },
  deps?: HitlServiceDeps
): Promise<ScanResultDto> {
  const now = options.now ?? new Date()
  const runId = crypto.randomUUID()
  const inputs = await loadWorkspaceScanInputs(db, options.workspaceId)
  if (!inputs.workspace || !inputs.policy) {
    throw new NotFoundError('Workspace atau kebijakan AI tidak ditemukan')
  }

  const skipResult = await evaluateSkipConditions(db, bindings, inputs, {
    runId,
    workspaceId: options.workspaceId,
    triggerType: options.triggerType,
    triggeredBy: options.triggeredBy,
    force: options.force,
    throwOnBlocked: options.throwOnBlocked,
    now
  })
  if (skipResult) {
    return skipResult
  }

  await generateWorkspaceForecastCore(
    db,
    options.workspaceId,
    { horizonDays: 7, horizonType: 'daily' },
    now
  )

  const analysis = await executeLlmOrFallback(
    db,
    bindings,
    buildMaskedContext(inputs),
    {
      runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      throwOnBlocked: options.throwOnBlocked,
      now
    },
    deps
  )
  if (!analysis.ok) {
    return analysis.earlyResult
  }

  const dedupeConflicts = await findActiveDedupeKeys(
    db,
    options.workspaceId,
    analysis.findings.proposals.map((p) => p.dedupeKey)
  )
  const freshProposals = analysis.findings.proposals.filter(
    (p) => !dedupeConflicts.has(p.dedupeKey)
  )
  const nextScheduledScanAt = new Date(now.getTime() + inputs.policy.scanIntervalHours * 3_600_000)

  await persistScanResultBatch(db, {
    runId,
    workspaceId: options.workspaceId,
    triggerType: options.triggerType,
    triggeredBy: options.triggeredBy,
    actorRole: options.actorRole,
    requestId: options.requestId,
    reportPeriod: options.reportPeriod ?? 'daily',
    modelId: analysis.modelId,
    inputTokens: analysis.inputTokens,
    outputTokens: analysis.outputTokens,
    maskedContextDigest: analysis.maskedContextDigest,
    insights: analysis.findings.insights,
    proposals: freshProposals,
    nextScheduledScanAt,
    now
  })

  await finalizeScanPersistence(bindings, options.workspaceId)

  return {
    run: buildRunDto({
      runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      status: 'completed',
      modelId: analysis.modelId,
      inputTokens: analysis.inputTokens,
      outputTokens: analysis.outputTokens,
      maskedContextDigest: analysis.maskedContextDigest,
      now
    }),
    insightsCreated: analysis.findings.insights.length,
    proposalsCreated: freshProposals.length,
    approvalsCreated: freshProposals.filter((p) => p.riskTier !== 1).length,
    proposalsSkippedDedupe: analysis.findings.proposals.length - freshProposals.length,
    autoSnoozed: false
  }
}
