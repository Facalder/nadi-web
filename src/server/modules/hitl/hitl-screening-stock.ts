import 'server-only'
import type { PurchasePlanDto } from '@/server/modules/forecast/forecast.types'
import { formatIdr, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { DASHBOARD_SUBPATHS } from '@/shared/routes'
import type { FindingAutoRestockDto } from '@/shared/screening'
import { hasKnownSupplier, listRestockBlockers, toRestockDraft } from './hitl-rules'
import type { Finding, ScreeningAutoRestockPolicy, ScreeningProduct } from './hitl-screening-rules'

const DEFAULT_POLICY: ScreeningAutoRestockPolicy = {
  autoRestockEnabled: false,
  autoRestockMaxOrderIdr: 0,
  autoRestockDailyMaxIdr: 0,
  killSwitchActive: false
}

function describeAutoRestock(
  policy: ScreeningAutoRestockPolicy,
  blockers: readonly string[],
  supplierName: string,
  totalIdr: number
): FindingAutoRestockDto {
  if (policy.killSwitchActive) {
    return {
      status: 'disabled',
      summary: 'Belanja otomatis nonaktif · asisten sedang dihentikan (Kill Switch aktif).',
      showSettingsLink: true
    }
  }
  if (!policy.autoRestockEnabled) {
    return {
      status: 'disabled',
      summary:
        'Belanja otomatis nonaktif · aktifkan di Pengaturan Asisten atau kirim ke Perlu Keputusan.',
      showSettingsLink: true
    }
  }
  if (blockers.length > 0) {
    return {
      status: 'needs_approval',
      summary: `Belanja otomatis tertahan · ${blockers.join(', ')}.`,
      showSettingsLink: false
    }
  }
  return {
    status: 'ready',
    summary: `Belanja otomatis aktif · siap dipesankan ke ${supplierName} (${formatIdr(totalIdr)}).`,
    showSettingsLink: false
  }
}

export function buildStockFindings(
  low: readonly ScreeningProduct[],
  plan: PurchasePlanDto | undefined,
  rawPolicy: ScreeningAutoRestockPolicy | null | undefined
): Finding[] {
  if (low.length === 0) return []
  const policy = rawPolicy ?? DEFAULT_POLICY
  const planByProduct = new Map((plan?.items ?? []).map((item) => [item.productId, item]))
  const findings: Finding[] = []
  const manual: ScreeningProduct[] = []

  for (const product of low) {
    const planItem = planByProduct.get(product.id)
    if (!plan || !planItem || !hasKnownSupplier(planItem)) {
      manual.push(product)
      continue
    }
    if (findings.length >= 5) continue
    const rawDraft = toRestockDraft(planItem, plan, policy)
    const draft = policy.killSwitchActive ? { ...rawDraft, autoRestock: false } : rawDraft
    const blockers = listRestockBlockers(planItem, draft.estimatedImpactIdr, policy)
    const unit = PRODUCT_UNIT_LABELS[planItem.unit]
    findings.push({
      id: `stock:${product.id}`,
      severity: product.stockQty <= 0 ? 'critical' : 'warning',
      title: `${product.name} stoknya menipis`,
      detail: `Sisa ${formatNumberId(product.stockQty)} ${unit}, saran beli ${formatNumberId(planItem.suggestedQty)} ${unit} (${formatIdr(draft.estimatedImpactIdr)}) ke ${planItem.supplierName}.`,
      actionLabel: draft.autoRestock ? 'Belanja otomatis' : 'Usulkan belanja stok',
      href: null,
      autoRestock: describeAutoRestock(
        policy,
        blockers,
        planItem.supplierName,
        draft.estimatedImpactIdr
      ),
      draft
    })
  }

  if (manual.length > 0) {
    const isOff = !policy.autoRestockEnabled || policy.killSwitchActive
    findings.push({
      id: 'stock',
      severity: manual.some((item) => item.stockQty <= 0) ? 'critical' : 'warning',
      title: `${manual.length} barang stoknya menipis`,
      detail: manual
        .slice(0, 3)
        .map((item) => item.name)
        .join(', '),
      actionLabel: 'Belanja stok',
      href: DASHBOARD_SUBPATHS.PURCHASE_ORDERS,
      autoRestock: {
        status: 'no_supplier',
        summary: isOff
          ? 'Belum bisa otomatis · pemasok belum tercatat dan belanja otomatis nonaktif.'
          : 'Belum bisa otomatis · pemasok dan harga beli belum tercatat di Belanja Stok.',
        showSettingsLink: isOff
      }
    })
  }
  return findings
}
