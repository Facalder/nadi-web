import { beforeAll, describe, expect, it } from 'vitest'
import { segmentCustomer } from '@/server/modules/hitl/hitl-screening-rules'
import type { ScreeningDto } from '@/shared/screening'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

describe('Pemeriksaan toko', () => {
  it('menandai jual rugi dan membuat saran harga lewat persetujuan', async () => {
    const { owner } = await createStore('Kedai Periksa')
    const product = await owner<{ id: string }>('POST', '/catalog/products', {
      sku: 'RUGI-01',
      name: 'Es Rugi',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'pcs',
      sellPriceIdr: 9000,
      costPriceIdr: 9500,
      stockQty: 30,
      minStockThreshold: 5,
      requiresKitchen: false
    })

    const screening = await owner<ScreeningDto>('GET', '/hitl/screening')
    const finding = screening.data.findings.find((item) => item.id === `margin:${product.data.id}`)

    expect(screening.status).toBe(200)
    expect(finding?.severity).toBe('critical')
    expect(screening.data.healthScore).toBeLessThan(100)

    const proposed = await owner('POST', '/hitl/screening/propose', { findingId: finding!.id })
    const again = await owner('POST', '/hitl/screening/propose', { findingId: finding!.id })
    const pending = await owner<{ items: Array<{ dedupeKey?: string; actionType: string }> }>(
      'GET',
      '/hitl/proposals?status=pending_approval'
    )

    expect(proposed.status).toBe(201)
    expect(again.status).toBe(201)
    expect(
      pending.data.items.filter((item) => item.actionType === 'price_change_apply')
    ).toHaveLength(1)
  })

  it('tidak menilai harga jual bahan baku', async () => {
    const { owner } = await createStore('Kedai Bahan')
    await owner('POST', '/catalog/products', {
      sku: 'BAHAN-01',
      name: 'Biji Kopi',
      category: 'Bahan',
      itemType: 'raw_material',
      unit: 'gram',
      sellPriceIdr: 0,
      costPriceIdr: 220,
      stockQty: 500,
      minStockThreshold: 100,
      requiresKitchen: false
    })

    const screening = await owner<ScreeningDto>('GET', '/hitl/screening')

    expect(screening.data.findings).toEqual([])
  })

  it('menolak temuan yang tidak ada', async () => {
    const { owner } = await createStore('Kedai Kosong')

    const res = await owner('POST', '/hitl/screening/propose', { findingId: 'margin:x' })

    expect(res.status).toBe(404)
  })

  it('mengelompokkan pelanggan dari kunjungan terakhir', () => {
    expect(segmentCustomer({ daysSinceVisit: 90, visits: 9, ageDays: 200 })).toBe(
      'Lama tidak datang'
    )
    expect(segmentCustomer({ daysSinceVisit: 3, visits: 6, ageDays: 200 })).toBe('Setia')
    expect(segmentCustomer({ daysSinceVisit: 3, visits: 1, ageDays: 5 })).toBe('Baru')
  })
})
