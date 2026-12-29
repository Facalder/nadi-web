import 'server-only'
import type { loadWorkspacePurchasePlan } from '@/server/modules/forecast/purchase-plan.service'
import { buildBundleDrafts, type loadRecentTransactionPairs } from './hitl-bundling'
import {
  applyLearnedRestockAdjustment,
  computeProposalConfidence,
  type learnRestockQuantityAdjustments
} from './hitl-learning'
import { acceptModelProposals } from './hitl-model-output'
import {
  buildExpenseCategorizationDrafts,
  buildFollowUpDrafts,
  buildRestockDrafts
} from './hitl-rules'
import type { askModel } from './hitl-scan-helpers'
import type { findQuietCustomers, loadWorkspaceScanInputs } from './hitl-scan-queries'
import type { buildStarterSeedProposalDraft } from './hitl-starter-recommendations'

type ScanInputs = Awaited<ReturnType<typeof loadWorkspaceScanInputs>>
export type ReadyScanInputs = ScanInputs & {
  workspace: NonNullable<ScanInputs['workspace']>
  policy: NonNullable<ScanInputs['policy']>
}

export function buildCandidateProposals(params: {
  inputs: ReadyScanInputs
  plan: Awaited<ReturnType<typeof loadWorkspacePurchasePlan>>
  quiet: Awaited<ReturnType<typeof findQuietCustomers>>
  promoName: string | null
  txPairs: Awaited<ReturnType<typeof loadRecentTransactionPairs>>
  restockAdjustments: ReturnType<typeof learnRestockQuantityAdjustments>
  starterProposal: ReturnType<typeof buildStarterSeedProposalDraft>
  modelProposals: NonNullable<Awaited<ReturnType<typeof askModel>>['findings']>['proposals']
  salesDaysCount: number
  maxPriceChangePercent?: number
}) {
  const {
    inputs,
    plan,
    quiet,
    promoName,
    txPairs,
    restockAdjustments,
    starterProposal,
    salesDaysCount
  } = params
  const confidence = computeProposalConfidence(salesDaysCount)
  const restock = buildRestockDrafts(plan, inputs.policy)
  const adjustedRestock = restock.proposals.map((d) =>
    applyLearnedRestockAdjustment(d, restockAdjustments, salesDaysCount)
  )
  const catalog = new Map(inputs.products.map((p) => [p.id, p]))
  const unitsByProduct = new Map<string, number>()
  for (const r of inputs.rollups) {
    unitsByProduct.set(r.productId, (unitsByProduct.get(r.productId) ?? 0) + r.unitsSold)
  }
  const bundleDrafts = buildBundleDrafts({
    products: inputs.products.map((p) => ({ ...p, unitsSold: unitsByProduct.get(p.id) ?? 0 })),
    txItems: txPairs,
    maxDiscountPercent: inputs.policy.maxDiscountPercent
  })
  const uncategorized = inputs.cashflows.filter(
    (e) => e.entryType === 'expense' && e.category === 'uncategorized'
  )
  const ruleCandidates = [
    ...(starterProposal ? [starterProposal] : []),
    ...adjustedRestock,
    ...bundleDrafts,
    ...buildExpenseCategorizationDrafts(uncategorized),
    ...buildFollowUpDrafts(quiet, inputs.workspace.name, promoName)
  ].map((d) => ({
    ...d,
    evidence: d.evidence ?? {
      source: 'rule' as const,
      confidence,
      dataDays: salesDaysCount,
      metrics: []
    }
  }))
  const modelCandidates = acceptModelProposals(params.modelProposals, {
    products: catalog,
    maxDiscountPercent: inputs.policy.maxDiscountPercent,
    maxPriceChangePercent: params.maxPriceChangePercent
  }).map((d) => ({
    ...d,
    evidence: { source: 'model' as const, confidence, dataDays: salesDaysCount, metrics: [] }
  }))
  return {
    catalog,
    unknownSupplier: restock.unknownSupplier,
    candidates: [...ruleCandidates, ...modelCandidates]
  }
}
