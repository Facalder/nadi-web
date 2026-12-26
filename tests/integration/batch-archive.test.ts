import { beforeAll, describe, expect, it } from 'vitest'
import type { BatchActionResult } from '@/shared/batch-schemas'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

type IdItem = {
  id: string
  name?: string
  fullName?: string
  category?: string
  isActive?: boolean
  leadTimeDays?: number
  segmentTag?: string
  minStockThreshold?: number
}
type ListPage = { items: IdItem[] }

beforeAll(prepareTestDatabase)

describe('Batch archive, update, dan delete lintas modul', () => {
  it('mengarsipkan, memulihkan, mengubah massal, menghapus produk serta menjaga isolasi tenant', async () => {
    const storeA = await createStore('Kedai Batch A')
    const storeB = await createStore('Kedai Batch B')

    const p1 = await storeA.owner<IdItem>('POST', '/catalog/products', {
      name: 'Kopi Susu Batch 1',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'porsi',
      sellPriceIdr: 20000,
      costPriceIdr: 8000,
      stockQty: 10,
      minStockThreshold: 3
    })
    const p2 = await storeA.owner<IdItem>('POST', '/catalog/products', {
      name: 'Kopi Susu Batch 2',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'porsi',
      sellPriceIdr: 22000,
      costPriceIdr: 9000,
      stockQty: 12,
      minStockThreshold: 4
    })
    const foreign = await storeB.owner<IdItem>('POST', '/catalog/products', {
      name: 'Menu Toko Lain',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'porsi',
      sellPriceIdr: 25000,
      costPriceIdr: 10000,
      stockQty: 5,
      minStockThreshold: 2
    })
    expect(p1.status).toBe(201)
    expect(p2.status).toBe(201)
    expect(foreign.status).toBe(201)

    const archived = await storeA.owner<BatchActionResult>('POST', '/catalog/products/batch', {
      action: 'archive',
      ids: [p1.data.id, foreign.data.id]
    })
    expect(archived.status).toBe(200)
    expect(archived.data.processedCount).toBe(1)

    const activeList = await storeA.owner<ListPage>('GET', '/catalog/products')
    expect(activeList.data.items.map((i) => i.id)).not.toContain(p1.data.id)
    expect(activeList.data.items.map((i) => i.id)).toContain(p2.data.id)

    const archivedList = await storeA.owner<ListPage>('GET', '/catalog/products?archived=true')
    expect(archivedList.data.items.map((i) => i.id)).toContain(p1.data.id)

    const foreignStillActive = await storeB.owner<ListPage>('GET', '/catalog/products')
    expect(foreignStillActive.data.items.map((i) => i.id)).toContain(foreign.data.id)

    const restored = await storeA.owner<BatchActionResult>('POST', '/catalog/products/batch', {
      action: 'unarchive',
      ids: [p1.data.id]
    })
    expect(restored.status).toBe(200)
    expect(restored.data.processedCount).toBe(1)

    const updated = await storeA.owner<BatchActionResult>('POST', '/catalog/products/batch', {
      action: 'update',
      ids: [p1.data.id, p2.data.id],
      patch: { isActive: false, minStockThreshold: 9 }
    })
    expect(updated.status).toBe(200)
    expect(updated.data.processedCount).toBe(2)

    const afterUpdate = await storeA.owner<ListPage>('GET', '/catalog/products')
    const updatedP1 = afterUpdate.data.items.find((i) => i.id === p1.data.id)
    expect(updatedP1?.isActive).toBe(false)
    expect(updatedP1?.minStockThreshold).toBe(9)

    const deleted = await storeA.owner<BatchActionResult>('POST', '/catalog/products/batch', {
      action: 'delete',
      ids: [p1.data.id, p2.data.id]
    })
    expect(deleted.status).toBe(200)
    expect(deleted.data.processedCount).toBe(2)

    const afterDelete = await storeA.owner<ListPage>('GET', '/catalog/products')
    expect(afterDelete.data.items.map((i) => i.id)).not.toContain(p1.data.id)
  })
})

describe('Batch archive, update, dan delete untuk pemasok, promo, dan pelanggan', () => {
  it('mendukung batch archive, update, dan delete untuk pemasok, promo, dan pelanggan', async () => {
    const store = await createStore('Kedai Ops Batch')

    const sup = await store.owner<IdItem>('POST', '/catalog/suppliers', {
      name: 'Pemasok Susu Segar',
      leadTimeDays: 2
    })
    const promo = await store.owner<IdItem>('POST', '/catalog/promos', {
      name: 'Diskon Pagi',
      code: 'PAGI10',
      promoType: 'percentage',
      discountValue: 10,
      startsAt: '2026-01-01',
      endsAt: '2026-12-31'
    })
    const cust = await store.owner<IdItem>('POST', '/customers', {
      fullName: 'Budi Pelanggan',
      phone: '081234567890',
      segmentTag: 'new'
    })
    expect(sup.status).toBe(201)
    expect(promo.status).toBe(201)
    expect(cust.status).toBe(201)

    const supUpd = await store.owner<BatchActionResult>('POST', '/catalog/suppliers/batch', {
      action: 'update',
      ids: [sup.data.id],
      patch: { leadTimeDays: 5 }
    })
    expect(supUpd.status).toBe(200)
    expect(supUpd.data.processedCount).toBe(1)

    const supArch = await store.owner<BatchActionResult>('POST', '/catalog/suppliers/batch', {
      action: 'archive',
      ids: [sup.data.id]
    })
    expect(supArch.data.processedCount).toBe(1)
    const supArchived = await store.owner<ListPage>('GET', '/catalog/suppliers?archived=true')
    expect(supArchived.data.items.map((i) => i.id)).toContain(sup.data.id)

    const promoUpd = await store.owner<BatchActionResult>('POST', '/catalog/promos/batch', {
      action: 'update',
      ids: [promo.data.id],
      patch: { isActive: false }
    })
    expect(promoUpd.data.processedCount).toBe(1)

    const promoDel = await store.owner<BatchActionResult>('POST', '/catalog/promos/batch', {
      action: 'delete',
      ids: [promo.data.id]
    })
    expect(promoDel.data.processedCount).toBe(1)

    const custUpd = await store.owner<BatchActionResult>('POST', '/customers/batch', {
      action: 'update',
      ids: [cust.data.id],
      patch: { segmentTag: 'vip', doNotContact: true }
    })
    expect(custUpd.data.processedCount).toBe(1)

    const custArch = await store.owner<BatchActionResult>('POST', '/customers/batch', {
      action: 'archive',
      ids: [cust.data.id]
    })
    expect(custArch.data.processedCount).toBe(1)
    const custArchived = await store.owner<ListPage>('GET', '/customers?archived=true')
    expect(custArchived.data.items.map((i) => i.id)).toContain(cust.data.id)
  })
})

describe('Batch update dan delete kas manual vs kas PO', () => {
  it('mengubah kategori dan menghapus kas manual serta melewati entri kas otomatis dari PO', async () => {
    const store = await createStore('Kedai Kas Batch')

    const manual = await store.owner<IdItem>('POST', '/pos/cashflow', {
      entryType: 'expense',
      category: 'lainnya',
      amountIdr: 50000,
      description: 'Beli Es Batu Manual'
    })
    expect(manual.status).toBe(201)

    const sup = await store.owner<IdItem>('POST', '/catalog/suppliers', {
      name: 'Pemasok Kopi PO',
      leadTimeDays: 1
    })
    const prod = await store.owner<IdItem>('POST', '/catalog/products', {
      name: 'Biji Kopi Arabika',
      category: 'Bahan',
      itemType: 'raw_material',
      unit: 'kg',
      sellPriceIdr: 0,
      costPriceIdr: 150000,
      stockQty: 2,
      minStockThreshold: 1
    })
    const po = await store.owner<IdItem>('POST', '/catalog/purchase-orders', {
      poNumber: 'PO-BATCH-001',
      supplierId: sup.data.id,
      issueNow: true,
      items: [{ productId: prod.data.id, qtyOrdered: 2, unitCostIdr: 150000 }]
    })
    expect(po.status).toBe(201)
    const received = await store.owner('POST', `/catalog/purchase-orders/${po.data.id}/receive`, {})
    expect(received.status).toBe(200)

    const cfList = await store.owner<ListPage>('GET', '/pos/cashflow')
    const poCashflow = cfList.data.items.find((i) => i.id !== manual.data.id)
    expect(poCashflow).toBeDefined()

    const updated = await store.owner<BatchActionResult>('POST', '/pos/cashflow/batch', {
      action: 'update',
      ids: [manual.data.id, poCashflow!.id],
      patch: { category: 'bahan_baku' }
    })
    expect(updated.status).toBe(200)
    expect(updated.data.processedCount).toBe(1)
    expect(updated.data.skippedCount).toBe(1)

    const deleted = await store.owner<BatchActionResult>('POST', '/pos/cashflow/batch', {
      action: 'delete',
      ids: [manual.data.id, poCashflow!.id]
    })
    expect(deleted.status).toBe(200)
    expect(deleted.data.processedCount).toBe(1)
    expect(deleted.data.skippedCount).toBe(1)
  })
})
