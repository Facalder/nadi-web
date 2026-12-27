import { describe, expect, it } from 'vitest'
import { summarizeAttachments } from '@/server/modules/chat/chat-prompt'
import { runForecastBacktest } from '@/server/modules/forecast/forecast-backtest'
import { learnDayOfWeekIndices } from '@/server/modules/forecast/forecast-engine'
import { buildBundleDrafts } from '@/server/modules/hitl/hitl-bundling'
import {
  applyLearnedRestockAdjustment,
  computeProposalConfidence,
  computeSuppressedDedupeKeys,
  learnRestockQuantityAdjustments,
  type DecisionHistoryRow
} from '@/server/modules/hitl/hitl-learning'
import { assertDiscountWithinLimit } from '@/server/modules/hitl/hitl-promo-execution'
import { buildExpenseCategorizationDrafts } from '@/server/modules/hitl/hitl-rules'
import { buildOverstockFindings } from '@/server/modules/hitl/hitl-screening-stock'
import { SYSTEM_ROLE_DEFINITIONS } from '@/shared/permissions'

describe('HITL Full Cycle & Guardrails', () => {
  it('rejects fixed discounts without minimum purchase or above delegation percent limit', () => {
    expect(() =>
      assertDiscountWithinLimit({
        promoType: 'fixed',
        discountValue: 10000,
        minPurchaseIdr: 0,
        maxDiscountPercent: 15
      })
    ).toThrow()

    expect(() =>
      assertDiscountWithinLimit({
        promoType: 'fixed',
        discountValue: 20000,
        minPurchaseIdr: 100000,
        maxDiscountPercent: 15
      })
    ).toThrow()

    expect(() =>
      assertDiscountWithinLimit({
        promoType: 'fixed',
        discountValue: 15000,
        minPurchaseIdr: 100000,
        maxDiscountPercent: 15
      })
    ).not.toThrow()
  })

  it('masks PII columns and free-text PII in CSV chat attachments', () => {
    const result = summarizeAttachments([
      {
        kind: 'csv',
        name: 'pelanggan.csv',
        mimeType: 'text/csv',
        content: [
          'Nama Pelanggan,Telepon,Catatan,Total',
          'Budi Santoso,081234567890,Kirim ke budi@mail.com,50000'
        ].join('\n')
      }
    ])
    expect(result.csvFiles[0]?.rows[0]).toEqual([
      '[DATA_PRIBADI_MASKED]',
      '[DATA_PRIBADI_MASKED]',
      'Kirim ke [EMAIL_MASKED]',
      '50000'
    ])
  })

  it('learns day-of-week indices from 56-day history and computes backtest metrics', () => {
    const rollups: Array<{ businessDate: string; productId: string; unitsSold: number }> = []
    const base = new Date('2026-12-26T12:00:00Z')
    for (let i = 56; i >= 1; i -= 1) {
      const d = new Date(base.getTime() - i * 86_400_000)
      const dow = d.getUTCDay()
      const units = dow === 6 || dow === 0 ? 40 : 15
      rollups.push({
        businessDate: d.toISOString().slice(0, 10),
        productId: 'p1',
        unitsSold: units
      })
    }
    const indices = learnDayOfWeekIndices(rollups)
    expect(indices[6]).toBeGreaterThan(indices[2])
    const bt = runForecastBacktest({
      rollups,
      calendarEvents: [],
      todayStr: '2026-12-26'
    })
    expect(bt).not.toBeNull()
    expect(bt?.evaluatedDays).toBeGreaterThanOrEqual(10)
    expect(bt?.points).toHaveLength(bt?.evaluatedDays ?? 0)
    expect(bt?.points.at(-1)).toMatchObject({ date: '2026-12-25', actualUnits: 15 })
    expect(bt?.points.every((point) => point.predictedUnits >= 0)).toBe(true)
  })

  it('generates bundle_draft from frequent co-purchases respecting cost floor', () => {
    const drafts = buildBundleDrafts({
      products: [
        {
          id: 'p-fast',
          name: 'Kopi Susu',
          itemType: 'finished_good',
          sellPriceIdr: 24000,
          costPriceIdr: 10000,
          unitsSold: 120
        },
        {
          id: 'p-slow',
          name: 'Croissant',
          itemType: 'finished_good',
          sellPriceIdr: 26000,
          costPriceIdr: 12000,
          unitsSold: 15
        }
      ],
      txItems: [
        { transactionId: 't1', productId: 'p-fast' },
        { transactionId: 't1', productId: 'p-slow' },
        { transactionId: 't2', productId: 'p-fast' },
        { transactionId: 't2', productId: 'p-slow' },
        { transactionId: 't3', productId: 'p-fast' },
        { transactionId: 't3', productId: 'p-slow' }
      ],
      maxDiscountPercent: 15
    })
    expect(drafts.length).toBe(1)
    expect(drafts[0]?.actionType).toBe('bundle_draft')
    expect(drafts[0]?.riskTier).toBe(1)
    const items = drafts[0]?.proposedPayload.items as Array<{ productId: string }>
    expect(items.length).toBe(2)
  })
})

describe('HITL Learning, Overstock, & Role Guardrails', () => {
  it('suppresses by decision reason window and learns repeated directional restock edits', () => {
    const now = new Date('2026-12-26T12:00:00Z')
    const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000)
    const history: DecisionHistoryRow[] = [
      {
        dedupeKey: 'k-timing',
        actionType: 'promo_draft',
        status: 'rejected',
        decisionReason: 'bad_timing',
        decidedAt: daysAgo(4),
        proposedPayloadJson: '{}',
        approvedPayloadJson: null
      },
      {
        dedupeKey: 'k-unsuitable',
        actionType: 'promo_draft',
        status: 'rejected',
        decisionReason: 'not_suitable',
        decidedAt: daysAgo(15),
        proposedPayloadJson: '{}',
        approvedPayloadJson: null
      },
      ...[1, 2, 3].map((i) => ({
        dedupeKey: `po_restock:p1:${i}`,
        actionType: 'po_issue' as const,
        status: 'executed' as const,
        decisionReason: null,
        decidedAt: daysAgo(i),
        proposedPayloadJson: JSON.stringify({ items: [{ productId: 'p1', qtyOrdered: 10 }] }),
        approvedPayloadJson: JSON.stringify({ items: [{ productId: 'p1', qtyOrdered: 15 }] })
      }))
    ]
    const suppressed = computeSuppressedDedupeKeys(history, now)
    expect(suppressed.has('k-timing')).toBe(false)
    expect(suppressed.has('k-unsuitable')).toBe(true)

    const adj = learnRestockQuantityAdjustments(history, null)
    expect(adj.get('p1')?.multiplier).toBe(1.3)
    const adjusted = applyLearnedRestockAdjustment(
      {
        riskTier: 2,
        actionType: 'po_issue',
        dedupeKey: 'po_restock:p1',
        title: 'Beli Susu 10 liter',
        rationaleSummary: 'Sisa tipis.',
        maskedEvidenceRefs: ['product:p1'],
        estimatedImpactIdr: 100000,
        proposedPayload: { items: [{ productId: 'p1', qtyOrdered: 10, unitCostIdr: 10000 }] }
      },
      adj,
      25
    )
    expect((adjusted.proposedPayload.items as Array<{ qtyOrdered: number }>)[0]?.qtyOrdered).toBe(
      13
    )
    expect(adjusted.evidence?.confidence).toBe(computeProposalConfidence(25))
    expect(adjusted.evidence?.adjustedFromEdits).toBe(3)
  })

  it('detects overstock findings, categorizes expenses, and enforces staff/cashier permissions', () => {
    const overstock = buildOverstockFindings(
      [
        {
          id: 'p1',
          name: 'Sirup Vanilla',
          sellPriceIdr: 0,
          costPriceIdr: 50000,
          stockQty: 80,
          minStockThreshold: 5,
          maxStockThreshold: 40,
          catalogVersion: 1,
          unitsSold30d: 10,
          isIngredient: true,
          ageDays: 40
        }
      ],
      undefined
    )
    expect(overstock.length).toBe(1)
    expect(overstock[0]?.id).toBe('overstock:p1')

    const expDrafts = buildExpenseCategorizationDrafts([
      { id: 'cf-1', description: 'Bayar tagihan listrik PLN bulan ini', amountIdr: 450000 }
    ])
    expect(expDrafts[0]?.proposedPayload.category).toBe('operasional')
    expect(expDrafts[0]?.riskTier).toBe(1)

    const staff = SYSTEM_ROLE_DEFINITIONS.find((r) => r.systemKey === 'staff')
    const cashier = SYSTEM_ROLE_DEFINITIONS.find((r) => r.systemKey === 'cashier')
    expect(staff?.permissions.includes('stock:operate')).toBe(true)
    expect(staff?.permissions.includes('products:manage')).toBe(false)
    expect(cashier?.permissions.includes('cashflow:read')).toBe(false)
  })
})
