import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { formatBusinessDate, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { loadWorkspacePurchasePlan } from '@/server/modules/forecast/purchase-plan.service'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { hasPermission } from '@/shared/permissions'
import type {
  CustomerScoreDto,
  ProposeFindingResultDto,
  ScreeningDto,
  SupplierScoreDto
} from '@/shared/screening'
import { runAutoRestock } from './hitl-auto-restock'
import { buildFollowUpDrafts } from './hitl-rules'
import {
  insertScreeningProposal,
  loadCustomerActivity,
  loadMoneyFacts,
  loadProductFacts,
  loadRestockPolicy,
  loadSupplierPoPrices,
  loadSupplierRows
} from './hitl-screening-queries'
import {
  buildStoreFindings,
  scoreHealth,
  scoreSuppliers,
  segmentCustomer,
  type Finding,
  type ScreeningAutoRestockPolicy
} from './hitl-screening-rules'
import type { GeneratedProposalDraft } from './hitl.types'

const DAY_MS = 86_400_000
const PRICED_PRODUCT_LIMIT = 10

type Screening = {
  findings: Finding[]
  suppliers: SupplierScoreDto[]
  customers: CustomerScoreDto[]
  drafts: Map<string, GeneratedProposalDraft>
  restockPolicy: ScreeningAutoRestockPolicy | null
}

async function screenSuppliers(
  workspaceId: string,
  productIds: readonly string[],
  bindings: RuntimeBindings
): Promise<SupplierScoreDto[]> {
  const db = requireDb(bindings)
  const [{ rows, orders }, priceHistory] = await Promise.all([
    loadSupplierRows(db, workspaceId),
    loadSupplierPoPrices(db, workspaceId, productIds)
  ])
  if (rows.length === 0) return []
  const latestByProduct = new Map<string, Map<string, number>>()
  for (const entry of priceHistory) {
    let bySupplier = latestByProduct.get(entry.productId)
    if (!bySupplier) {
      bySupplier = new Map<string, number>()
      latestByProduct.set(entry.productId, bySupplier)
    }
    if (!bySupplier.has(entry.supplierId)) {
      bySupplier.set(entry.supplierId, entry.unitPriceIdr)
    }
  }
  const ratios = new Map<string, number[]>()
  for (const bySupplier of latestByProduct.values()) {
    const prices = [...bySupplier.values()].filter((price) => price > 0)
    if (prices.length === 0) continue
    const cheapest = Math.min(...prices)
    for (const [supplierId, unitPriceIdr] of bySupplier) {
      if (unitPriceIdr <= 0) continue
      const values = ratios.get(supplierId) ?? []
      ratios.set(supplierId, [...values, cheapest / unitPriceIdr])
    }
  }
  return scoreSuppliers(
    rows.map((row) => {
      const values = ratios.get(row.id)
      return {
        supplierId: row.id,
        name: row.name,
        leadTimeDays: row.leadTimeDays,
        orderCount: orders.get(row.id) ?? 0,
        priceRatio: values ? values.reduce((a, b) => a + b, 0) / values.length : null
      }
    })
  )
}

async function screenCustomers(
  workspaceId: string,
  storeName: string,
  bindings: RuntimeBindings,
  now: Date
) {
  const rows = await loadCustomerActivity(
    requireDb(bindings),
    workspaceId,
    new Date(now.getTime() - 180 * DAY_MS)
  )
  const drafts = new Map<string, GeneratedProposalDraft>()
  const customers: CustomerScoreDto[] = rows.map((row) => {
    const lastAt = row.lastAt ? new Date(row.lastAt) : row.createdAt
    const daysSinceVisit = Math.floor((now.getTime() - lastAt.getTime()) / DAY_MS)
    const segment = segmentCustomer({
      daysSinceVisit,
      visits: row.visits,
      ageDays: Math.floor((now.getTime() - row.createdAt.getTime()) / DAY_MS)
    })
    const reachable = daysSinceVisit > 30 && row.phone && !row.doNotContact
    const findingId = reachable ? `customer:${row.id}` : null
    if (findingId) {
      const [draft] = buildFollowUpDrafts(
        [{ maskCode: row.maskCode, lastTransactionAt: lastAt }],
        storeName,
        null
      )
      drafts.set(findingId, draft!)
    }
    return {
      customerId: row.id,
      name: row.name,
      segment,
      daysSinceVisit,
      visits: row.visits,
      spentIdr: row.spentIdr ?? 0,
      findingId
    }
  })
  return { customers, drafts }
}

async function runScreening(
  actor: AuthActor,
  bindings: RuntimeBindings,
  now: Date
): Promise<Screening> {
  const workspace = requireActiveWorkspace(actor)
  const { workspaceId, effectivePermissions } = workspace
  const db = requireDb(bindings)
  const since = addDaysToDateKey(formatBusinessDate(now, 'Asia/Jakarta'), -30)
  const can = (permission: Parameters<typeof hasPermission>[1]) =>
    hasPermission(effectivePermissions, permission)
  const [products, purchasePlan, restockPolicy, money, customers] = await Promise.all([
    can('products:read') ? loadProductFacts(db, workspaceId, since) : null,
    can('products:read')
      ? loadWorkspacePurchasePlan(db, workspaceId, now)
      : Promise.resolve(undefined),
    can('products:read') ? loadRestockPolicy(db, workspaceId) : Promise.resolve(null),
    loadMoneyFacts(db, workspaceId, now),
    can('customers:read')
      ? screenCustomers(workspaceId, workspace.workspaceName, bindings, now)
      : null
  ])
  const findings = buildStoreFindings({
    products: (products?.rows ?? []).map((row) => ({
      ...row,
      unitsSold30d: products?.sales.get(row.id) ?? 0,
      isIngredient: row.itemType === 'raw_material',
      ageDays: Math.floor((now.getTime() - row.createdAt.getTime()) / DAY_MS)
    })),
    purchasePlan,
    restockPolicy,
    expense7dIdr: can('cashflow:read') ? money.expense7dIdr : 0,
    priorWeeklyExpenseIdr: can('cashflow:read') ? money.priorWeeklyExpenseIdr : 0,
    cashVarianceIdr: can('cashflow:read') ? money.cashVarianceIdr : 0
  })
  const drafts = new Map(customers?.drafts ?? [])
  for (const finding of findings) {
    if (finding.draft) drafts.set(finding.id, finding.draft)
  }
  const priced = (products?.rows ?? []).slice(0, PRICED_PRODUCT_LIMIT).map((row) => row.id)
  return {
    findings,
    customers: customers?.customers ?? [],
    suppliers: can('suppliers:read') ? await screenSuppliers(workspaceId, priced, bindings) : [],
    drafts,
    restockPolicy
  }
}

export async function getStoreScreening(
  actor: AuthActor,
  bindings: RuntimeBindings,
  now = new Date()
): Promise<ScreeningDto> {
  const result = await runScreening(actor, bindings, now)
  return {
    healthScore: scoreHealth(result.findings),
    findings: result.findings.map(({ draft: _draft, ...finding }) => finding),
    suppliers: result.suppliers,
    customers: result.customers
  }
}

export async function proposeFromScreening(
  actor: AuthActor,
  findingId: string,
  bindings: RuntimeBindings,
  now = new Date()
): Promise<ProposeFindingResultDto> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const screening = await runScreening(actor, bindings, now)
  const draft = screening.drafts.get(findingId)
  if (!draft) throw new NotFoundError('Temuan ini sudah tidak berlaku. Muat ulang halaman.')
  const db = requireDb(bindings)
  const proposalId = await insertScreeningProposal(db, {
    workspaceId,
    actorId: actor.userId,
    draft,
    now
  })
  if (proposalId && draft.autoRestock && screening.restockPolicy) {
    const ordered = await runAutoRestock(db, {
      workspaceId,
      drafts: [{ ...draft, id: proposalId }],
      maxOrderIdr: screening.restockPolicy.autoRestockMaxOrderIdr,
      now
    })
    return { proposed: true, executed: ordered.has(proposalId) }
  }
  return { proposed: true, executed: false }
}
