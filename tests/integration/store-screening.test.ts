import { beforeAll, describe, expect, it } from 'vitest'
import { segmentCustomer } from '@/server/modules/hitl/hitl-screening-rules'
import type { ProposeFindingResultDto, ScreeningDto } from '@/shared/screening'
import {
  allowAutoRestock,
  createLowStockItem,
  createSupplier,
  listAssistantOrders,
  listProposals
} from '../support/assistant-fixture'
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

describe('Belanja stok otomatis dari pemeriksaan', () => {
  it('menampilkan status auto-restock dan mengirim usulan belanja stok saat nonaktif', async () => {
    const store = await createStore('Kedai Restock Manual')
    const supplierId = await createSupplier(store, 'Pemasok Kopi')
    const productId = await createLowStockItem(store, {
      name: 'Es Americano Aren',
      unitCostIdr: 5000,
      supplierId
    })

    const screening = await store.owner<ScreeningDto>('GET', '/hitl/screening')
    const finding = screening.data.findings.find((item) => item.id === `stock:${productId}`)

    expect(finding?.href).toBeNull()
    expect(finding?.actionLabel).toBe('Usulkan belanja stok')
    expect(finding?.autoRestock?.status).toBe('disabled')
    expect(finding?.autoRestock?.showSettingsLink).toBe(true)

    const proposed = await store.owner<ProposeFindingResultDto>('POST', '/hitl/screening/propose', {
      findingId: finding!.id
    })
    const pending = await listProposals(store, 'pending_approval')

    expect(proposed.status).toBe(201)
    expect(proposed.data).toEqual({ proposed: true, executed: false })
    expect(pending.filter((item) => item.actionType === 'po_issue')).toHaveLength(1)
  })

  it('mengeksekusi belanja otomatis dari kartu temuan saat semua syarat terpenuhi', async () => {
    const store = await createStore('Kedai Restock Auto')
    const supplierId = await createSupplier(store, 'Pemasok Susu')
    const productId = await createLowStockItem(store, {
      name: 'Susu Oat',
      unitCostIdr: 2000,
      supplierId,
      salesDays: 20
    })
    await allowAutoRestock(store, {
      autoRestockMaxOrderIdr: 500_000,
      autoRestockDailyMaxIdr: 1_000_000
    })

    const screening = await store.owner<ScreeningDto>('GET', '/hitl/screening')
    const finding = screening.data.findings.find((item) => item.id === `stock:${productId}`)

    expect(finding?.href).toBeNull()
    expect(finding?.actionLabel).toBe('Belanja otomatis')
    expect(finding?.autoRestock?.status).toBe('ready')

    const proposed = await store.owner<ProposeFindingResultDto>('POST', '/hitl/screening/propose', {
      findingId: finding!.id
    })
    const orders = await listAssistantOrders(store.workspaceId)

    expect(proposed.status).toBe(201)
    expect(proposed.data).toEqual({ proposed: true, executed: true })
    expect(orders).toHaveLength(1)
    expect(orders[0]?.status).toBe('issued')
  })

  it('menjelaskan alasan belum bisa otomatis jika pemasok belum tercatat', async () => {
    const store = await createStore('Kedai Tanpa Pemasok')
    await createLowStockItem(store, { name: 'Sirup Gula', salesDays: 5 })

    const screening = await store.owner<ScreeningDto>('GET', '/hitl/screening')
    const finding = screening.data.findings.find((item) => item.id === 'stock')

    expect(finding?.href).toBe('/produk/pesanan')
    expect(finding?.autoRestock?.status).toBe('no_supplier')
  })
})
