import 'server-only'
import type { PurchasePlanDto } from '@/server/modules/forecast/forecast.types'
import { formatIdr, formatNumberId } from '@/shared/format'
import { DASHBOARD_SUBPATHS } from '@/shared/routes'
import type {
  CustomerSegment,
  FindingSeverity,
  StoreFindingDto,
  SupplierScoreDto
} from '@/shared/screening'
import { isSafePriceChange } from './hitl-model-output'
import { buildOverstockFindings, buildStockFindings } from './hitl-screening-stock'
import type { GeneratedProposalDraft } from './hitl.types'

const THIN_MARGIN = 1.1
const TARGET_MARKUP = 1.3
const SLOW_DISCOUNT = 0.9
const PENALTY: Record<FindingSeverity, number> = { critical: 15, warning: 8, info: 3 }

export type ScreeningProduct = {
  id: string
  name: string
  sellPriceIdr: number
  costPriceIdr: number
  stockQty: number
  minStockThreshold: number
  maxStockThreshold?: number | null
  catalogVersion: number
  unitsSold30d: number
  isIngredient: boolean
  ageDays: number
}

export type Finding = StoreFindingDto & { draft?: GeneratedProposalDraft }

export type ScreeningAutoRestockPolicy = {
  autoRestockEnabled: boolean
  autoRestockMaxOrderIdr: number
  autoRestockDailyMaxIdr: number
  killSwitchActive: boolean
}

export type ScreeningFacts = {
  products: readonly ScreeningProduct[]
  purchasePlan?: PurchasePlanDto
  restockPolicy?: ScreeningAutoRestockPolicy | null
  expense7dIdr: number
  priorWeeklyExpenseIdr: number
  cashVarianceIdr: number
}

function priceDraft(
  product: ScreeningProduct,
  newSellPriceIdr: number,
  why: string
): GeneratedProposalDraft | undefined {
  if (newSellPriceIdr === product.sellPriceIdr || !isSafePriceChange(product, newSellPriceIdr)) {
    return undefined
  }
  return {
    riskTier: 2,
    actionType: 'price_change_apply',
    dedupeKey: `price:${product.id}`,
    title: `Ubah harga ${product.name} jadi ${formatIdr(newSellPriceIdr)}`,
    rationaleSummary: why,
    maskedEvidenceRefs: [`product:${product.id}`],
    estimatedImpactIdr: 0,
    proposedPayload: {
      productId: product.id,
      productName: product.name,
      currentSellPriceIdr: product.sellPriceIdr,
      newSellPriceIdr
    },
    targetEntityType: 'product',
    targetEntityId: product.id,
    expectedTargetVersion: product.catalogVersion
  }
}

const roundPrice = (value: number) => Math.floor(value / 500) * 500

function marginFinding(product: ScreeningProduct): Finding[] {
  const { costPriceIdr, sellPriceIdr } = product
  if (product.isIngredient || costPriceIdr <= 0) return []
  if (sellPriceIdr >= costPriceIdr * THIN_MARGIN) return []
  const below = sellPriceIdr < costPriceIdr
  const detail = `Harga jual ${formatIdr(sellPriceIdr)}, modal ${formatIdr(costPriceIdr)}.`
  const target = roundPrice(Math.min(costPriceIdr * TARGET_MARKUP, sellPriceIdr * 1.2))
  const draft = priceDraft(product, target, detail)
  return [
    {
      id: `margin:${product.id}`,
      severity: below ? 'critical' : 'warning',
      title: below
        ? `${product.name} dijual di bawah modal`
        : `Untung ${product.name} sangat tipis`,
      detail,
      actionLabel: draft ? 'Sarankan harga baru' : 'Ubah harga',
      href: draft ? null : DASHBOARD_SUBPATHS.PRODUCTS,
      draft
    }
  ]
}

function slowFinding(product: ScreeningProduct): Finding[] {
  if (
    product.isIngredient ||
    product.unitsSold30d > 0 ||
    product.stockQty <= 0 ||
    product.ageDays < 30
  )
    return []
  if (product.sellPriceIdr <= 0) return []
  const detail = `Tidak terjual dalam 30 hari, sisa stok ${formatNumberId(product.stockQty)}.`
  const draft = priceDraft(product, roundPrice(product.sellPriceIdr * SLOW_DISCOUNT), detail)
  if (!draft) return []
  return [
    {
      id: `slow:${product.id}`,
      severity: 'info',
      title: `${product.name} tidak laku`,
      detail,
      actionLabel: 'Sarankan turun harga 10%',
      href: null,
      draft
    }
  ]
}

function link(
  id: string,
  severity: FindingSeverity,
  title: string,
  detail: string,
  actionLabel: string,
  href: string
): Finding {
  return { id, severity, title, detail, actionLabel, href }
}

export function buildStoreFindings(facts: ScreeningFacts): Finding[] {
  const low = facts.products.filter((item) => item.stockQty <= item.minStockThreshold)
  const noCost = facts.products.filter((item) => item.costPriceIdr <= 0)
  const findings: Finding[] = [
    ...facts.products.flatMap(marginFinding),
    ...facts.products.flatMap(slowFinding).slice(0, 5),
    ...buildStockFindings(low, facts.purchasePlan, facts.restockPolicy),
    ...buildOverstockFindings(facts.products, facts.purchasePlan)
  ]
  if (facts.priorWeeklyExpenseIdr > 0 && facts.expense7dIdr > facts.priorWeeklyExpenseIdr * 1.5) {
    findings.push(
      link(
        'expense',
        'warning',
        'Pengeluaran minggu ini melonjak',
        `${formatIdr(facts.expense7dIdr)}, biasanya sekitar ${formatIdr(facts.priorWeeklyExpenseIdr)} per minggu.`,
        'Lihat keuangan',
        DASHBOARD_SUBPATHS.FINANCE
      )
    )
  }
  if (facts.cashVarianceIdr > 0) {
    findings.push(
      link(
        'cash',
        'warning',
        'Ada selisih kas minggu ini',
        `Total selisih ${formatIdr(facts.cashVarianceIdr)}.`,
        'Periksa shift',
        DASHBOARD_SUBPATHS.SHIFTS
      )
    )
  }
  if (noCost.length > 0) {
    findings.push(
      link(
        'cost-missing',
        'info',
        `${noCost.length} barang belum punya harga modal`,
        'Tanpa harga modal, untung dan rugi tidak bisa dihitung.',
        'Lengkapi data',
        DASHBOARD_SUBPATHS.PRODUCTS
      )
    )
  }
  const rank: Record<FindingSeverity, number> = { critical: 0, warning: 1, info: 2 }
  return findings.sort((a, b) => rank[a.severity] - rank[b.severity])
}

export function scoreHealth(findings: readonly Finding[]): number {
  return Math.max(0, 100 - findings.reduce((sum, item) => sum + PENALTY[item.severity], 0))
}

export type SupplierFacts = {
  supplierId: string
  name: string
  leadTimeDays: number
  orderCount: number
  priceRatio: number | null
}

export function scoreSuppliers(rows: readonly SupplierFacts[]): SupplierScoreDto[] {
  return rows
    .map((row) => {
      const price = row.priceRatio ?? 0.5
      const lead = Math.max(0, 1 - row.leadTimeDays / 14)
      const history = Math.min(1, row.orderCount / 5)
      return {
        supplierId: row.supplierId,
        name: row.name,
        score: Math.round(50 * price + 30 * lead + 20 * history),
        reasons: [
          row.priceRatio === null
            ? 'Belum ada catatan harga'
            : `Harga ${Math.round(row.priceRatio * 100)}% dari termurah`,
          `Kirim ${row.leadTimeDays} hari`,
          `${row.orderCount} pesanan`
        ]
      }
    })
    .sort((a, b) => b.score - a.score)
}

export function segmentCustomer(input: {
  daysSinceVisit: number
  visits: number
  ageDays: number
}): CustomerSegment {
  if (input.daysSinceVisit > 60) return 'Lama tidak datang'
  if (input.daysSinceVisit > 30) return 'Mulai jarang'
  if (input.visits >= 5) return 'Setia'
  return input.ageDays <= 30 ? 'Baru' : 'Biasa'
}
