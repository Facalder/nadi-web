import 'server-only'
import { and, eq, gte, isNull } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { posTransactionItems, posTransactions } from '@/server/db/schema'
import { formatIdr } from '@/shared/format'
import type { GeneratedProposalDraft } from './hitl.types'

export type BundleProductInput = {
  id: string
  name: string
  itemType: string
  sellPriceIdr: number
  costPriceIdr: number
  unitsSold: number
}

export type TransactionPairRow = {
  transactionId: string
  productId: string
}

const MIN_CO_PURCHASE_COUNT = 3

export async function loadRecentTransactionPairs(
  db: AppDatabase,
  workspaceId: string,
  since: Date
): Promise<TransactionPairRow[]> {
  return db
    .select({
      transactionId: posTransactionItems.transactionId,
      productId: posTransactionItems.productId
    })
    .from(posTransactionItems)
    .innerJoin(
      posTransactions,
      and(
        eq(posTransactions.id, posTransactionItems.transactionId),
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.status, 'completed'),
        gte(posTransactions.transactedAt, since),
        isNull(posTransactions.deletedAt)
      )
    )
    .where(eq(posTransactionItems.workspaceId, workspaceId))
    .limit(2000)
}

export function buildBundleDrafts(params: {
  products: readonly BundleProductInput[]
  txItems: readonly TransactionPairRow[]
  maxDiscountPercent: number
}): GeneratedProposalDraft[] {
  const finished = new Map(
    params.products
      .filter((p) => p.itemType === 'finished_good' && p.sellPriceIdr > 0)
      .map((p) => [p.id, p])
  )
  if (finished.size < 2 || params.txItems.length < MIN_CO_PURCHASE_COUNT * 2) return []

  const byTx = new Map<string, Set<string>>()
  for (const row of params.txItems) {
    if (!finished.has(row.productId)) continue
    const set = byTx.get(row.transactionId) ?? new Set<string>()
    set.add(row.productId)
    byTx.set(row.transactionId, set)
  }

  const pairCounts = new Map<string, number>()
  for (const set of byTx.values()) {
    const ids = [...set].sort((a, b) => a.localeCompare(b))
    if (ids.length < 2) continue
    for (let i = 0; i < ids.length; i += 1) {
      for (let j = i + 1; j < ids.length; j += 1) {
        const key = `${ids[i]}::${ids[j]}`
        pairCounts.set(key, (pairCounts.get(key) ?? 0) + 1)
      }
    }
  }

  const sortedUnits = [...finished.values()].map((p) => p.unitsSold).sort((a, b) => a - b)
  const medianUnits = sortedUnits[Math.floor(sortedUnits.length / 2)] ?? 0
  const maxPct = Math.max(1, Math.min(15, params.maxDiscountPercent))

  const ranked = [...pairCounts.entries()]
    .filter(([, count]) => count >= MIN_CO_PURCHASE_COUNT)
    .map(([key, coCount]) => {
      const [idA, idB] = key.split('::')
      const a = finished.get(idA)!
      const b = finished.get(idB)!
      const isFastSlow =
        (a.unitsSold > medianUnits && b.unitsSold <= medianUnits) ||
        (b.unitsSold > medianUnits && a.unitsSold <= medianUnits)
      const score = coCount * (isFastSlow ? 2 : 1)
      return { a, b, coCount, isFastSlow, score }
    })
    .sort((x, y) => y.score - x.score)

  const drafts: GeneratedProposalDraft[] = []
  for (const candidate of ranked) {
    if (drafts.length >= 2) break
    const totalSell = candidate.a.sellPriceIdr + candidate.b.sellPriceIdr
    const totalCost = candidate.a.costPriceIdr + candidate.b.costPriceIdr
    const maxSafeDiscount = totalCost > 0 ? Math.max(0, totalSell - totalCost) : totalSell
    const targetDiscount = Math.floor((totalSell * maxPct) / 100 / 500) * 500
    const discountValue = Math.min(targetDiscount, maxSafeDiscount)
    if (discountValue < 500) continue
    const bundlePrice = totalSell - discountValue
    if (totalCost > 0 && bundlePrice < totalCost) continue

    const pairTag = [candidate.a.id, candidate.b.id].sort((a, b) => a.localeCompare(b)).join('_')
    const pairLabel = `${candidate.a.name} + ${candidate.b.name}`
    const fastSlowNote = candidate.isFastSlow
      ? ' Menggabungkan menu laris dan menu yang lebih lambat untuk mendongkrak perputaran.'
      : ''
    drafts.push({
      riskTier: 1,
      actionType: 'bundle_draft',
      dedupeKey: `bundle:${pairTag}`,
      title: `Paket hemat ${pairLabel} (${formatIdr(bundlePrice)})`,
      rationaleSummary: `Dibeli bersama ${candidate.coCount} kali dalam 30 hari terakhir. Harga normal ${formatIdr(totalSell)}, diskon paket ${formatIdr(discountValue)} menjadi ${formatIdr(bundlePrice)}.${fastSlowNote}`,
      maskedEvidenceRefs: [`product:${candidate.a.id}`, `product:${candidate.b.id}`],
      estimatedImpactIdr: bundlePrice * candidate.coCount,
      proposedPayload: {
        name: `Paket ${pairLabel}`.slice(0, 80),
        promoType: 'bundle',
        discountValue,
        minPurchaseIdr: 0,
        durationDays: 14,
        items: [
          { productId: candidate.a.id, requiredQty: 1 },
          { productId: candidate.b.id, requiredQty: 1 }
        ]
      },
      targetEntityType: 'promo',
      targetEntityId: null,
      expectedTargetVersion: null
    })
  }
  return drafts
}
