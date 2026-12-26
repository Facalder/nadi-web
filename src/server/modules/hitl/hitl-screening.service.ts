import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { formatBusinessDate, requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { compareSupplierOffers } from '@/server/modules/catalog/catalog-discovery.service'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import { hasPermission } from '@/shared/permissions'
import type { CustomerScoreDto, ScreeningDto, SupplierScoreDto } from '@/shared/screening'
import { buildFollowUpDrafts } from './hitl-rules'
import {
  insertScreeningProposal,
  loadCustomerActivity,
  loadMoneyFacts,
  loadProductFacts,
  loadSupplierRows
} from './hitl-screening-queries'
import {
  buildStoreFindings,
  scoreHealth,
  scoreSuppliers,
  segmentCustomer,
  type Finding
} from './hitl-screening-rules'
import type { GeneratedProposalDraft } from './hitl.types'

const DAY_MS = 86_400_000
const PRICED_PRODUCT_LIMIT = 10

type Screening = {
  findings: Finding[]
  suppliers: SupplierScoreDto[]
  customers: CustomerScoreDto[]
  drafts: Map<string, GeneratedProposalDraft>
}

async function screenSuppliers(
  actor: AuthActor,
  workspaceId: string,
  productIds: readonly string[],
  bindings: RuntimeBindings
): Promise<SupplierScoreDto[]> {
  const { rows, orders } = await loadSupplierRows(requireDb(bindings), workspaceId)
  if (rows.length === 0) return []
  const offers = await Promise.all(
    productIds.map((id) => compareSupplierOffers(actor, id, bindings))
  )
  const ratios = new Map<string, number[]>()
  const distances = new Map<string, number>()
  for (const list of offers) {
    const cheapest = list.find((item) => item.unitPriceIdr !== null)?.unitPriceIdr
    for (const offer of list) {
      if (offer.distanceKm !== null) distances.set(offer.supplierId, offer.distanceKm)
      if (!cheapest || offer.unitPriceIdr === null) continue
      const values = ratios.get(offer.supplierId) ?? []
      ratios.set(offer.supplierId, [...values, cheapest / offer.unitPriceIdr])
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
        distanceKm: distances.get(row.id) ?? null,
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
  const [products, money, customers] = await Promise.all([
    can('products:read') ? loadProductFacts(db, workspaceId, since) : null,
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
    suppliers: can('suppliers:read')
      ? await screenSuppliers(actor, workspaceId, priced, bindings)
      : [],
    drafts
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
): Promise<{ proposed: true }> {
  const { workspaceId } = requireActiveWorkspace(actor)
  const draft = (await runScreening(actor, bindings, now)).drafts.get(findingId)
  if (!draft) throw new NotFoundError('Temuan ini sudah tidak berlaku. Muat ulang halaman.')
  await insertScreeningProposal(requireDb(bindings), {
    workspaceId,
    actorId: actor.userId,
    draft,
    now
  })
  return { proposed: true }
}
