import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

describe('barang yang diarsipkan', () => {
  it('tidak lagi dihitung, disarankan, atau dijual', async () => {
    const { owner } = await createStore()
    const menu = await owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Menu Lama',
      sellPriceIdr: 10000,
      stockQty: 0,
      minStockThreshold: 5
    })
    const promo = await owner<{ id: string }>('POST', '/catalog/promos', {
      name: 'Promo Lama',
      promoType: 'fixed',
      discountValue: 1000,
      startsAt: new Date(Date.now() - 86_400_000).toISOString(),
      endsAt: new Date(Date.now() + 86_400_000).toISOString()
    })
    expect(promo.status).toBe(201)
    const before = await owner<{ lowStockCount: number }>('GET', '/dashboard/today')
    expect(before.data.lowStockCount).toBe(1)

    await owner('POST', '/catalog/products/batch', { action: 'archive', ids: [menu.data.id] })
    await owner('POST', '/catalog/promos/batch', { action: 'archive', ids: [promo.data.id] })

    const today = await owner<{ lowStockCount: number }>('GET', '/dashboard/today')
    expect(today.data.lowStockCount).toBe(0)
    const plan = await owner('GET', '/forecast/plan')
    expect(JSON.stringify(plan.data)).not.toContain(menu.data.id)
    const screening = await owner('GET', '/hitl/screening')
    expect(JSON.stringify(screening.data)).not.toContain(menu.data.id)
    const summary = await owner<{ productsWithoutCostCount: number }>(
      'GET',
      '/pos/cashflow/summary?period=today'
    )
    expect(summary.data.productsWithoutCostCount).toBe(0)

    const sale = await owner('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      orderType: 'takeaway',
      amountPaidIdr: 10000,
      items: [{ productId: menu.data.id, qty: 1 }]
    })
    expect(sale.status).toBe(400)
    expect(sale.error?.message).toContain('Menu Lama')

    const other = await owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Menu Aktif',
      sellPriceIdr: 10000,
      stockQty: 5
    })
    const withPromo = await owner('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      orderType: 'takeaway',
      amountPaidIdr: 10000,
      promoId: promo.data.id,
      items: [{ productId: other.data.id, qty: 1 }]
    })
    expect(withPromo.status).toBe(404)
  })
})
