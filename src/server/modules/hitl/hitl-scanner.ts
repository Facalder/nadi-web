import 'server-only'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import { bumpModuleCache, formatBusinessDate } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { loadWorkspacePurchasePlan } from '@/server/modules/forecast/purchase-plan.service'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { APP_CONSTANTS } from '@/shared/constants'
import type { AiAgentTriggerType, AiReportPeriod } from '@/shared/enums'
import { computeNextScanDate } from '@/shared/scan-schedule'
import { runAutoRestock } from './hitl-auto-restock'
import { acceptModelProposals } from './hitl-model-output'
import {
  findInsertedProposalIds,
  persistScanResultBatch,
  persistSkippedOrHaltedRunBatch
} from './hitl-mutations'
import { computeAutoSnoozeState } from './hitl-pii-redactor'
import { buildFollowUpDrafts, buildRestockDrafts, buildRuleInsights } from './hitl-rules'
import {
  askModel,
  buildMaskedContext,
  buildRunDto,
  finalizeScanPersistence,
  hasAiDirtyFlag,
  pickLatestInsightDto,
  summarizeSales,
  sumExpenses
} from './hitl-scan-helpers'
import { announceScanOutcome } from './hitl-scan-notifications'
import {
  countModelRunsSince,
  findFollowUpPromo,
  findQuietCustomers,
  findSuppressedDedupeKeys,
  loadWorkspaceScanInputs
} from './hitl-scan-queries'
import {
  assessStoreDataGaps,
  buildDataReadinessInsight,
  buildStarterSeedProposalDraft
} from './hitl-starter-recommendations'
import type { HitlServiceDeps, ScanResultDto } from './hitl.types'

type ScanInputs = Awaited<ReturnType<typeof loadWorkspaceScanInputs>>
type ReadyInputs = ScanInputs & {
  workspace: NonNullable<ScanInputs['workspace']>
  policy: NonNullable<ScanInputs['policy']>
}

type ScanOptions = {
  workspaceId: string
  triggerType: AiAgentTriggerType
  reportPeriod?: AiReportPeriod
  triggeredBy: string | null
  actorRole: string | null
  force?: boolean
  throwOnBlocked?: boolean
  requestId?: string
  now?: Date
}

const daysBefore = (now: Date, days: number) => new Date(now.getTime() - days * 86_400_000)

const nextScanAt = ({ policy }: ReadyInputs, now: Date) => computeNextScanDate(policy, now)

async function findSkipReason(
  bindings: RuntimeBindings,
  inputs: ReadyInputs,
  options: ScanOptions,
  now: Date
): Promise<'KILL_SWITCH_ACTIVE' | 'AUTO_SNOOZED' | 'UNCHANGED' | null> {
  if (inputs.policy.killSwitchActive) return 'KILL_SWITCH_ACTIVE'
  if (options.force) return null

  const lastActivityAt =
    inputs.recentProposals
      .map((proposal) => proposal.decidedAt)
      .filter((decidedAt): decidedAt is Date => decidedAt !== null)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null
  const snoozed = computeAutoSnoozeState({
    triggerType: options.triggerType,
    recentProposalStatuses: inputs.recentProposals.map((proposal) => proposal.status),
    lastActivityAt,
    now
  })
  if (snoozed && !inputs.policy.autoRestockEnabled) return 'AUTO_SNOOZED'

  if (options.triggerType !== 'proactive_scan') return null
  const lastScanMs = inputs.policy.lastProactiveScanAt?.getTime() ?? 0
  const lastChangeMs = inputs.policy.lastDataMutatedAt?.getTime() ?? 0
  if (lastScanMs === 0 || lastChangeMs > lastScanMs) return null
  return (await hasAiDirtyFlag(bindings, options.workspaceId)) ? null : 'UNCHANGED'
}

async function recordSkippedRun(
  db: AppDatabase,
  inputs: ReadyInputs,
  options: ScanOptions,
  reason: NonNullable<Awaited<ReturnType<typeof findSkipReason>>>,
  run: { runId: string; now: Date }
): Promise<ScanResultDto> {
  const halted = reason === 'KILL_SWITCH_ACTIVE'
  const status = halted ? 'halted_kill_switch' : 'skipped_no_changes'
  const errorCode = reason === 'UNCHANGED' ? null : reason
  await persistSkippedOrHaltedRunBatch(db, {
    runId: run.runId,
    workspaceId: options.workspaceId,
    triggerType: options.triggerType,
    triggeredBy: options.triggeredBy,
    status,
    errorCode,
    nextScheduledScanAt: halted ? null : nextScanAt(inputs, run.now),
    now: run.now
  })
  if (halted && options.throwOnBlocked) {
    throw new ConflictError('Asisten sedang dihentikan, pemeriksaan dibatalkan', reason)
  }
  return {
    run: buildRunDto({ ...options, ...run, status, errorCode }),
    insightsCreated: 0,
    proposalsCreated: 0,
    approvalsCreated: 0,
    proposalsSkippedDedupe: 0,
    autoSnoozed: reason === 'AUTO_SNOOZED',
    latestInsight: null
  }
}

async function analyzeStore(
  db: AppDatabase,
  bindings: RuntimeBindings,
  inputs: ReadyInputs,
  options: ScanOptions,
  now: Date,
  deps?: HitlServiceDeps
) {
  const { workspaceId } = options
  const [plan, suppressed, quiet, promoName, modelRuns] = await Promise.all([
    loadWorkspacePurchasePlan(db, workspaceId, now),
    findSuppressedDedupeKeys(db, workspaceId, daysBefore(now, APP_CONSTANTS.SUGGESTION_QUIET_DAYS)),
    findQuietCustomers(db, workspaceId, {
      quietBefore: daysBefore(now, APP_CONSTANTS.FOLLOW_UP_AFTER_DAYS),
      messagedSince: daysBefore(now, APP_CONSTANTS.FOLLOW_UP_GAP_DAYS),
      limit: 5
    }),
    findFollowUpPromo(db, workspaceId, now),
    countModelRunsSince(db, workspaceId, daysBefore(now, 1))
  ])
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
  const mayAskModel =
    options.triggerType !== 'proactive_scan' && modelRuns < APP_CONSTANTS.AI_MAX_MODEL_RUNS_PER_DAY
  const context = buildMaskedContext(inputs, sales)
  const { findings, ...model } = await askModel(bindings, context, mayAskModel, deps, {
    emptyStoreMode: gaps.needsStarterSeed
  })

  const restock = buildRestockDrafts(plan, inputs.policy)
  const catalog = new Map(inputs.products.map((product) => [product.id, product]))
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
  const candidates = [
    ...(starterProposal ? [starterProposal] : []),
    ...restock.proposals,
    ...buildFollowUpDrafts(quiet, inputs.workspace.name, promoName),
    ...acceptModelProposals(findings?.proposals ?? [], {
      products: catalog,
      maxDiscountPercent: inputs.policy.maxDiscountPercent
    })
  ]
  const taken = new Set(suppressed)
  const proposals = candidates
    .filter((draft) => {
      if (taken.has(draft.dedupeKey)) return false
      taken.add(draft.dedupeKey)
      return true
    })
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
    unknownSupplier: restock.unknownSupplier,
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

export async function runWorkspaceScanCore(
  db: AppDatabase,
  bindings: RuntimeBindings,
  options: ScanOptions,
  deps?: HitlServiceDeps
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

  const found = await analyzeStore(db, bindings, inputs, options, now, deps)
  const { model } = found
  await persistScanResultBatch(db, {
    ...model,
    runId,
    workspaceId: options.workspaceId,
    triggerType: options.triggerType,
    triggeredBy: options.triggeredBy,
    actorRole: options.actorRole,
    requestId: options.requestId,
    reportPeriod: options.reportPeriod ?? 'daily',
    insights: found.insights,
    proposals: found.proposals,
    nextScheduledScanAt: nextScanAt(inputs, now),
    now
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
  if (ordered.size > 0) await bumpModuleCache('catalog', bindings)

  const pending = saved.filter((draft) => !ordered.has(draft.id))
  const reportPeriod = options.reportPeriod ?? 'daily'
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
    run: buildRunDto({ ...options, ...model, runId, status: 'completed', now }),
    insightsCreated: found.insights.length,
    proposalsCreated: saved.length,
    approvalsCreated: pending.length,
    proposalsSkippedDedupe: found.candidateCount - saved.length,
    autoSnoozed: false,
    latestInsight
  }
}
