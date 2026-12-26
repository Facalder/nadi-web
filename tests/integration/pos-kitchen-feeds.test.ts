import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

describe('Antrean dapur: penjualan tanpa menu dapur', () => {
  it('tidak muncul di daftar selesai maupun dibatalkan', async () => {
    const { owner } = await createStore()
    const product = await owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Kerupuk Kemasan',
      requiresKitchen: false,
      sellPriceIdr: 5000,
      stockQty: 10
    })
    const order = {
      paymentMethod: 'qris',
      amountPaidIdr: 5000,
      items: [{ productId: product.data.id, qty: 1 }]
    }
    expect((await owner('POST', '/pos/transactions', order)).status).toBe(201)
    const sale = await owner<{ id: string }>('POST', '/pos/transactions', order)
    const voided = await owner('POST', `/pos/transactions/${sale.data.id}/void`, {
      reason: 'Salah input barang'
    })
    expect(voided.status).toBe(200)

    expect((await owner('GET', '/pos/kitchen/recent')).data).toEqual([])
    expect((await owner('GET', '/pos/kitchen/voided')).data).toEqual([])
  })
})
