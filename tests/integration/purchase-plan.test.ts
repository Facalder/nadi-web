import { beforeAll, describe, expect, it } from 'vitest'
import { createCashier, createStore, prepareTestDatabase } from '../support/store-fixture'

type Plan = {
  hasSalesData: boolean
  items: Array<{ productId: string; suggestedQty: number; supplierName: string | null }>
}

async function createSoldOutSoon(owner: Awaited<ReturnType<typeof createStore>>['owner']) {
  const product = await owner<{ id: string }>('POST', '/catalog/products', {
    name: 'Roti Isi',
    sellPriceIdr: 10000,
    costPriceIdr: 4000,
    stockQty: 8,
    minStockThreshold: 4
  })
  await owner('POST', '/pos/transactions', {
    paymentMethod: 'qris',
    amountPaidIdr: 40000,
    items: [{ productId: product.data.id, qty: 4 }]
  })
  return product.data.id
}

beforeAll(prepareTestDatabase)

describe('GET /forecast/plan', () => {
  it('menghitung langsung dari penjualan tanpa menekan tombol, hanya untuk toko sendiri', async () => {
    const store = await createStore()
    const other = await createStore()
    const productId = await createSoldOutSoon(store.owner)

    const plan = await store.owner<Plan>('GET', '/forecast/plan')
    const otherPlan = await other.owner<Plan>('GET', '/forecast/plan')

    expect(plan.status).toBe(200)
    expect(plan.data.hasSalesData).toBe(true)
    expect(plan.data.items.map((item) => item.productId)).toEqual([productId])
    expect(plan.data.items[0]?.suggestedQty).toBeGreaterThan(0)
    expect(otherPlan.data.items).toEqual([])
  })

  it('memakai pemasok pesanan terakhir dan berhenti menyarankan setelah dipesan cukup', async () => {
    const { owner } = await createStore()
    const productId = await createSoldOutSoon(owner)
    const supplier = await owner<{ id: string }>('POST', '/catalog/suppliers', {
      name: 'Toko Roti Sari',
      leadTimeDays: 3
    })
    const first = await owner<Plan>('GET', '/forecast/plan')

    const order = await owner('POST', '/catalog/purchase-orders', {
      supplierId: supplier.data.id,
      issueNow: true,
      items: [{ productId, qtyOrdered: 2, unitCostIdr: 4000 }]
    })
    const partly = await owner<Plan>('GET', '/forecast/plan')

    expect(order.status).toBe(201)
    expect(partly.data.items[0]?.supplierName).toBe('Toko Roti Sari')
    expect(partly.data.items[0]?.suggestedQty).toBe((first.data.items[0]?.suggestedQty ?? 0) - 2)

    await owner('POST', '/catalog/purchase-orders', {
      supplierId: supplier.data.id,
      issueNow: true,
      items: [{ productId, qtyOrdered: 1000, unitCostIdr: 4000 }]
    })

    expect((await owner<Plan>('GET', '/forecast/plan')).data.items).toEqual([])
  })

  it('ditolak untuk kasir', async () => {
    const store = await createStore()
    const cashier = await createCashier(store)

    expect((await cashier('GET', '/forecast/plan')).status).toBe(403)
  })
})
