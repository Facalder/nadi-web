import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { formatBusinessDate } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { loadWorkspacePurchasePlan } from '@/server/modules/forecast/purchase-plan.service'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { APP_CONSTANTS } from '@/shared/constants'
import { computeNextScanDate } from '@/shared/scan-schedule'
import { runAutoRestock } from './hitl-auto-restock'
import { loadRecentTransactionPairs } from './hitl-bundling'
import { generateAnomalousStockTasks } from './hitl-field-check.service'
import {
  buildPreferenceSummaryForContext,
  computeSuppressedDedupeKeys,
  learnRestockQuantityAdjustments
} from './hitl-learning'
import { findInsertedProposalIds, persistScanResultBatch } from './hitl-mutations'
import { buildRuleInsights } from './hitl-rules'
import { buildCandidateProposals, type ReadyScanInputs } from './hitl-scan-candidates'
import {
  askModel,
  buildMaskedContext,
  buildRunDto,
  finalizeScanPersistence,
  pickLatestInsightDto,
  summarizeSales,
  sumExpenses
} from './hitl-scan-helpers'
import { announceScanOutcome } from './hitl-scan-notifications'
import {
  countModelRunsSince,
  findFollowUpPromo,
  findQuietCustomers,
  loadDecisionHistoryForLearning,
  loadWorkspaceScanInputs
} from './hitl-scan-queries'
import {
  claimRunningScan,
  findSkipReason,
  recordSkippedRun,
  runWithScanTracking,
  type SkipScanOptions
} from './hitl-scan-skip'
import {
  assessStoreDataGaps,
  buildDataReadinessInsight,
  buildStarterSeedProposalDraft
} from './hitl-starter-recommendations'
import type { HitlServiceDeps, ScanResultDto } from './hitl.types'

type ReadyInputs = ReadyScanInputs

type ScanOptions = SkipScanOptions

const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * 86_400_000)

const nextScanAt = ({ policy }: ReadyInputs, now: Date) => computeNextScanDate(policy, now)

async function analyzeStore(
  db: AppDatabase,
  bindings: RuntimeBindings,
  inputs: ReadyInputs,
  options: ScanOptions,
  now: Date,
  deps?: HitlServiceDeps
) {
  const { workspaceId } = options
  const [plan, decisionHistory, quiet, promoName, modelRuns, txPairs] = await Promise.all([
    loadWorkspacePurchasePlan(db, workspaceId, now),
    loadDecisionHistoryForLearning(db, workspaceId, daysBefore(now, 90)),
    findQuietCustomers(db, workspaceId, {
      quietBefore: daysBefore(now, APP_CONSTANTS.FOLLOW_UP_AFTER_DAYS),
      messagedSince: daysBefore(now, APP_CONSTANTS.FOLLOW_UP_GAP_DAYS),
      limit: 5
    }),
    findFollowUpPromo(db, workspaceId, now),
    countModelRunsSince(db, workspaceId, daysBefore(now, 1)),
    loadRecentTransactionPairs(db, workspaceId, daysBefore(now, 30))
  ])
  const resetAt = inputs.policy.learningResetAt ?? null
  const suppressed = computeSuppressedDedupeKeys(decisionHistory, now)
  const restockAdjustments = learnRestockQuantityAdjustments(decisionHistory, resetAt)
  const ownerPrefs = buildPreferenceSummaryForContext(decisionHistory, resetAt)
  const today = formatBusinessDate(now, inputs.workspace.timezone)
  const sales = summarizeSales(inputs.rollups, addDaysToDateKey(today, -6))
  const salesDaysCount = new Set(inputs.rollups.map((row) => row.businessDate)).size
  const existingCatalog = {
    products: inputs.products,
    supplierNames: inputs.supplierNames,
    categoryCount: inputs.categoryCount,
    recipeCount: inputs.recipeCount,
    salesDaysCount,
    customerCount: inputs.customers.length
  }
  const gaps = assessStoreDataGaps(existingCatalog)
  const serverEnv = getServerEnv(bindings)
  const mayAskModel =
    options.triggerType !== 'proactive_scan' && modelRuns < serverEnv.AI_MAX_MODEL_RUNS_PER_DAY
  const { findings, ...model } = await askModel(
    bindings,
    buildMaskedContext(inputs, sales, ownerPrefs),
    mayAskModel,
    deps,
    { emptyStoreMode: gaps.needsStarterSeed }
  )
  const llmStarter = (findings?.proposals ?? []).find(
    (item) => item.actionType === 'starter_data_seed'
  )
  const starterProposal = buildStarterSeedProposalDraft({
    businessType: inputs.workspace.businessType,
    businessTypeLabel: inputs.workspace.businessTypeLabel,
    existing: existingCatalog,
    gaps,
    llmPayload: llmStarter?.proposedPayload,
    llmRationale: llmStarter?.rationaleSummary
  })
  const { catalog, unknownSupplier, candidates } = buildCandidateProposals({
    inputs,
    plan,
    quiet,
    promoName,
    txPairs,
    restockAdjustments,
    starterProposal,
    modelProposals: findings?.proposals ?? [],
    salesDaysCount,
    maxPriceChangePercent: serverEnv.AI_MAX_PRICE_CHANGE_PERCENT
  })
  const taken = new Set(suppressed)
  const proposals = candidates
    .filter((draft) => (!taken.has(draft.dedupeKey) ? (taken.add(draft.dedupeKey), true) : false))
    .map((draft) => ({ ...draft, id: crypto.randomUUID() }))

  const modelInsights = (findings?.insights ?? []).map((insight) => ({
    ...insight,
    productId: insight.productId && catalog.has(insight.productId) ? insight.productId : null
  }))
  const readinessInsight = buildDataReadinessInsight({
    businessType: inputs.workspace.businessType,
    businessTypeLabel: inputs.workspace.businessTypeLabel,
    gaps,
    starterProposal,
    salesDaysCount,
    hasModelInsight: modelInsights.length > 0
  })
  const ruleInsights = buildRuleInsights({
    lowStock: inputs.products.filter((p) => !p.hasRecipe && p.stockQty <= p.minStockThreshold),
    unknownSupplier,
    revenue7dIdr: sales.revenue7dIdr,
    expenseSummaryIdr: sumExpenses(inputs.cashflows),
    hasModelInsights: modelInsights.length > 0,
    skipHealthyFallback: gaps.isCatalogEmpty || Boolean(readinessInsight)
  })
  const insights = (
    options.triggerType === 'proactive_scan'
      ? []
      : [...(readinessInsight ? [readinessInsight] : []), ...ruleInsights, ...modelInsights]
  ).map((item) => ({ ...item, id: crypto.randomUUID() }))
  return { model, proposals, insights, candidateCount: candidates.length }
}

async function executeClaimedScan(
  db: AppDatabase,
  bindings: RuntimeBindings,
  inputs: ReadyInputs,
  options: ScanOptions,
  runId: string,
  now: Date,
  deps?: HitlServiceDeps
): Promise<ScanResultDto> {
  const reportPeriod = options.reportPeriod ?? 'daily'
  const found = await runWithScanTracking(db, options.workspaceId, runId, async () => {
    const res = await analyzeStore(db, bindings, inputs, options, now, deps)
    await persistScanResultBatch(db, {
      ...res.model,
      runId,
      workspaceId: options.workspaceId,
      triggerType: options.triggerType,
      triggeredBy: options.triggeredBy,
      actorRole: options.actorRole,
      requestId: options.requestId,
      reportPeriod,
      insights: res.insights,
      proposals: res.proposals,
      nextScheduledScanAt: nextScanAt(inputs, now),
      updateExistingRun: true,
      now
    })
    return res
  })
  const inserted = await findInsertedProposalIds(db, options.workspaceId, runId)
  const saved = found.proposals.filter((draft) => inserted.has(draft.id))
  const ordered = await runAutoRestock(db, {
    workspaceId: options.workspaceId,
    drafts: saved,
    maxOrderIdr: inputs.policy.autoRestockMaxOrderIdr,
    now
  })
  await finalizeScanPersistence(bindings, options.workspaceId)
  await generateAnomalousStockTasks(db, options.workspaceId, now)

  const pending = saved.filter((draft) => !ordered.has(draft.id))
  const latestInsight = pickLatestInsightDto(found.insights, {
    workspaceId: options.workspaceId,
    runId,
    reportPeriod,
    now
  })
  await announceScanOutcome(db, bindings, {
    workspaceId: options.workspaceId,
    runId,
    autoOrders: ordered.size,
    pending,
    latestInsight,
    emailOwner: options.triggeredBy === null,
    now
  })
  return {
    run: buildRunDto({ ...options, ...found.model, runId, status: 'completed', now }),
    insightsCreated: found.insights.length,
    proposalsCreated: saved.length,
    approvalsCreated: pending.length,
    proposalsSkippedDedupe: found.candidateCount - saved.length,
    autoSnoozed: false,
    latestInsight
  }
}

export async function runWorkspaceScanCore(
  db: AppDatabase,
  bindings: RuntimeBindings,
  options: ScanOptions,
  deps?: HitlServiceDeps,
  waitUntil?: (promise: Promise<unknown>) => void
): Promise<ScanResultDto> {
  const now = options.now ?? new Date()
  const runId = crypto.randomUUID()
  const loaded = await loadWorkspaceScanInputs(db, options.workspaceId, now)
  if (!loaded.workspace || !loaded.policy) {
    throw new NotFoundError('Toko atau aturan asisten tidak ditemukan')
  }
  const inputs = loaded as ReadyInputs
  const reason = await findSkipReason(bindings, inputs, options, now)
  if (reason) return recordSkippedRun(db, inputs, options, reason, { runId, now })
  const existingRunning = await claimRunningScan(db, options, runId, now)
  if (existingRunning) return existingRunning
  const workPromise = executeClaimedScan(db, bindings, inputs, options, runId, now, deps)
  if (waitUntil) {
    waitUntil(workPromise.catch(() => undefined))
  }
  if (options.background) {
    if (!waitUntil) {
      void workPromise.catch(() => undefined)
    }
    return {
      run: buildRunDto({ ...options, runId, status: 'running', now }),
      insightsCreated: 0,
      proposalsCreated: 0,
      approvalsCreated: 0,
      proposalsSkippedDedupe: 0,
      autoSnoozed: false,
      latestInsight: null
    }
  }
  return workPromise
}
