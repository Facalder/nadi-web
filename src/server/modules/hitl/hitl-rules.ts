import 'server-only'
import type { PurchasePlanDto, PurchasePlanItemDto } from '@/server/modules/forecast/forecast.types'
import type { CashflowCategory } from '@/shared/enums'
import { formatDateId, formatIdr, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { buildFollowUpTemplate } from '@/shared/whatsapp'
import type { GeneratedInsightDraft, GeneratedProposalDraft } from './hitl.types'

const MIN_SALES_DAYS = 14

export type RestockPolicy = {
  autoRestockEnabled: boolean
  autoRestockMaxOrderIdr: number
}

type SupplierKnown = PurchasePlanItemDto & {
  supplierId: string
  supplierName: string
  unitCostIdr: number
}

export const hasKnownSupplier = (item: PurchasePlanItemDto): item is SupplierKnown =>
  item.supplierId !== null && item.supplierName !== null && item.unitCostIdr !== null

export function listRestockBlockers(
  item: SupplierKnown,
  totalIdr: number,
  policy: RestockPolicy
): string[] {
  const blockers: string[] = []
  if (item.salesDays < MIN_SALES_DAYS) blockers.push('penjualannya belum 14 hari')
  if (item.openOrderQty > 0) blockers.push('sudah ada pesanan yang belum datang')
  if (totalIdr > policy.autoRestockMaxOrderIdr) {
    blockers.push(
      `${formatIdr(totalIdr)} di atas batas per pesanan ${formatIdr(policy.autoRestockMaxOrderIdr)}`
    )
  }
  return blockers
}

function describeNeed(item: PurchasePlanItemDto, plan: PurchasePlanDto): string {
  const unit = PRODUCT_UNIT_LABELS[item.unit]
  const outlook = item.runOutDate
    ? `perkiraan habis ${formatDateId(item.runOutDate)}`
    : 'sudah di batas minimum'
  const busy = plan.busyDays.find((day) => day.upliftPercent > 0)
  return [
    `Sisa ${formatNumberId(item.stockQty)} ${unit}, terpakai sekitar ${item.dailyDemand.toLocaleString('id-ID')} per hari, ${outlook}.`,
    busy ? `Ada ${busy.titles[0]} pada ${formatDateId(busy.date)}.` : ''
  ]
    .filter(Boolean)
    .join(' ')
}

export function toRestockDraft(
  item: SupplierKnown,
  plan: PurchasePlanDto,
  policy: RestockPolicy
): GeneratedProposalDraft {
  const qtyOrdered = item.suggestedQty
  const totalIdr = qtyOrdered * item.unitCostIdr
  const blockers = listRestockBlockers(item, totalIdr, policy)
  const needsAsk =
    policy.autoRestockEnabled && blockers.length > 0
      ? ` Perlu izin karena ${blockers.join(' dan ')}.`
      : ''
  return {
    riskTier: 2,
    actionType: 'po_issue',
    dedupeKey: `po_restock:${item.productId}`,
    title: `Beli ${item.name} ${formatNumberId(qtyOrdered)} ${PRODUCT_UNIT_LABELS[item.unit]}`,
    rationaleSummary: `${describeNeed(item, plan)}${needsAsk}`,
    maskedEvidenceRefs: [`product:${item.productId}`],
    estimatedImpactIdr: totalIdr,
    proposedPayload: {
      supplierId: item.supplierId,
      supplierName: item.supplierName,
      items: [
        {
          productId: item.productId,
          productName: item.name,
          unit: item.unit,
          qtyOrdered,
          unitCostIdr: item.unitCostIdr
        }
      ]
    },
    targetEntityType: 'purchase_order',
    targetEntityId: null,
    expectedTargetVersion: null,
    autoRestock: policy.autoRestockEnabled && blockers.length === 0
  }
}

export function buildRestockDrafts(plan: PurchasePlanDto, policy: RestockPolicy) {
  const due = plan.items.filter((item) => item.orderByDate <= plan.today)
  return {
    proposals: due.filter(hasKnownSupplier).map((item) => toRestockDraft(item, plan, policy)),
    unknownSupplier: due.filter((item) => !hasKnownSupplier(item)).map((item) => item.name)
  }
}

export function buildFollowUpDrafts(
  quietCustomers: ReadonlyArray<{ maskCode: string; lastTransactionAt: Date | null }>,
  storeName: string,
  promoName: string | null
): GeneratedProposalDraft[] {
  return quietCustomers.map((customer) => ({
    riskTier: 1,
    actionType: 'customer_followup_draft',
    dedupeKey: `followup:${customer.maskCode}`,
    title: 'Sapa pelanggan yang lama tidak datang',
    rationaleSummary: `Terakhir belanja ${formatDateId(customer.lastTransactionAt)}.`,
    maskedEvidenceRefs: [`customer:${customer.maskCode}`],
    estimatedImpactIdr: 0,
    proposedPayload: {
      customerMaskCode: customer.maskCode,
      messageTemplate: buildFollowUpTemplate(storeName, promoName)
    },
    targetEntityType: 'customer_message',
    targetEntityId: null,
    expectedTargetVersion: null
  }))
}

const EXPENSE_CATEGORY_HINTS: ReadonlyArray<{ category: CashflowCategory; pattern: RegExp }> = [
  {
    category: 'bahan_baku',
    pattern:
      /(?:kopi|susu|gula|tepung|telur|ayam|daging|sayur|buah|bahan|beras|minyak|bumbu|sirup|es batu)/i
  },
  { category: 'gaji', pattern: /(?:gaji|upah|lembur|bonus|thr|kasbon|karyawan|barista|kasir)/i },
  {
    category: 'marketing',
    pattern: /(?:iklan|ads|promo|brosur|spanduk|banner|endorse|instagram|tiktok|meta)/i
  },
  {
    category: 'operasional',
    pattern:
      /(?:listrik|air|pdam|wifi|internet|sewa|gas|lpg|plastik|cup|sedotan|kemasan|sabun|servis|ongkir)/i
  }
]

export function inferExpenseCategory(description: string): CashflowCategory {
  for (const rule of EXPENSE_CATEGORY_HINTS) {
    if (rule.pattern.test(description)) return rule.category
  }
  return 'lainnya'
}

export function buildExpenseCategorizationDrafts(
  entries: ReadonlyArray<{ id: string; description: string; amountIdr: number }>
): GeneratedProposalDraft[] {
  return entries.slice(0, 5).map((entry) => {
    const category = inferExpenseCategory(entry.description)
    return {
      riskTier: 1,
      actionType: 'expense_categorization',
      dedupeKey: `expense_cat:${entry.id}`,
      title: `Kategorikan pengeluaran "${entry.description.slice(0, 40)}"`,
      rationaleSummary: `Catatan pengeluaran ${formatIdr(entry.amountIdr)} belum memiliki kategori. Disarankan masuk ke kategori "${category}".`,
      maskedEvidenceRefs: [`cashflow:${entry.id}`],
      estimatedImpactIdr: entry.amountIdr,
      proposedPayload: {
        cashflowEntryId: entry.id,
        description: entry.description,
        amountIdr: entry.amountIdr,
        category
      },
      targetEntityType: 'cashflow_entry',
      targetEntityId: entry.id,
      expectedTargetVersion: null
    }
  })
}

const listNames = (names: readonly string[]) =>
  names.length > 3 ? `${names.slice(0, 3).join(', ')}, dan lainnya` : names.join(', ')

export function buildRuleInsights(facts: {
  lowStock: ReadonlyArray<{ id: string; name: string }>
  unknownSupplier: readonly string[]
  revenue7dIdr: number
  expenseSummaryIdr: number
  hasModelInsights: boolean
  skipHealthyFallback?: boolean
}): GeneratedInsightDraft[] {
  const insights: GeneratedInsightDraft[] = []
  const metrics = {
    lowStockCount: facts.lowStock.length,
    recentRevenueIdr: facts.revenue7dIdr,
    expenseSummaryIdr: facts.expenseSummaryIdr
  }
  if (facts.lowStock.length > 0) {
    insights.push({
      insightType: 'stockout_warning',
      healthStatus: facts.lowStock.length >= 3 ? 'critical' : 'attention',
      severity: 'warning',
      title: `${facts.lowStock.length} stok sudah di batas minimum`,
      summaryText: `Cek stok ${listNames(facts.lowStock.map((product) => product.name))}.`,
      metrics,
      productId: facts.lowStock[0].id
    })
  }
  if (facts.unknownSupplier.length > 0) {
    insights.push({
      insightType: 'stockout_warning',
      healthStatus: 'attention',
      severity: 'warning',
      title: `${facts.unknownSupplier.length} bahan/menu perlu dibeli, pemasoknya belum diketahui`,
      summaryText: `Buat catatan pertama di Belanja Stok: ${listNames(facts.unknownSupplier)}.`,
      metrics,
      productId: null
    })
  }
  if (insights.length === 0 && !facts.hasModelInsights && !facts.skipHealthyFallback) {
    insights.push({
      insightType: 'business_health_pulse',
      healthStatus: 'healthy',
      severity: 'info',
      title: 'Stok masih aman',
      summaryText: `Omzet 7 hari terakhir ${formatIdr(facts.revenue7dIdr)}.`,
      metrics,
      productId: null
    })
  }
  return insights
}
