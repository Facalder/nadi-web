import { beforeAll, describe, expect, it } from 'vitest'
import { createCashier, createStore, prepareTestDatabase } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

async function sellKitchenItem() {
  const { owner } = await createStore()
  const product = await owner<{ id: string }>('POST', '/catalog/products', {
    name: 'Nasi Goreng Uji',
    requiresKitchen: true,
    sellPriceIdr: 20000,
    stockQty: 10
  })
  const sale = await owner<{ id: string }>('POST', '/pos/transactions', {
    paymentMethod: 'qris',
    paymentReference: 'REF-RAHASIA',
    amountPaidIdr: 20000,
    items: [{ productId: product.data.id, qty: 1 }]
  })
  return { owner, productId: product.data.id, txId: sale.data.id }
}

describe('Keamanan Kasir dan Dapur', () => {
  it('void bersamaan hanya mengembalikan stok sekali', async () => {
    const { owner, productId, txId } = await sellKitchenItem()
    const results = await Promise.all(
      [1, 2].map(() =>
        owner('POST', `/pos/transactions/${txId}/void`, { reason: 'Pesanan dibatalkan' })
      )
    )
    expect(results.map((result) => result.status).sort()).toEqual([200, 409])

    const products = await owner<{ items: Array<{ id: string; stockQty: number }> }>(
      'GET',
      '/catalog/products'
    )
    expect(products.data.items.find((item) => item.id === productId)?.stockQty).toBe(10)
  })

  it('tidak mengirim data pembayaran ke layar dapur', async () => {
    const { owner, txId } = await sellKitchenItem()
    const queue = await owner<Array<Record<string, unknown>>>('GET', '/pos/kitchen')
    const moved = await owner<Record<string, unknown>>('PATCH', `/pos/kitchen/${txId}/status`, {
      fulfillmentStatus: 'preparing'
    })
    for (const order of [queue.data[0], moved.data]) {
      expect(order).toHaveProperty('receiptNo')
      const text = JSON.stringify(order)
      expect(text).not.toContain('REF-RAHASIA')
      expect(text).not.toMatch(/(total|subtotal|amountPaid|unitPrice|unitCost|lineTotal)Idr/)
      expect(text).not.toMatch(/cashierId|customerId|shiftId|paymentMethod/)
    }
  })

  it('kasir hanya melihat shift miliknya', async () => {
    const store = await createStore()
    const cashier = await createCashier(store)
    await store.owner('POST', '/pos/shifts/open', { openingCashIdr: 500000 })
    await cashier('POST', '/pos/shifts/open', { openingCashIdr: 100000 })
    type Page = { items: Array<{ openingCashIdr: number }> }
    const mine = await cashier<Page>('GET', '/pos/shifts')
    expect(mine.data.items.map((shift) => shift.openingCashIdr)).toEqual([100000])
    const all = await store.owner<Page>('GET', '/pos/shifts')
    expect(all.data.items).toHaveLength(2)
  })

  it('mine=true tidak mengembalikan shift kasir lain kepada pemilik', async () => {
    const store = await createStore()
    const cashier = await createCashier(store)
    await cashier('POST', '/pos/shifts/open', { openingCashIdr: 100000 })
    type Page = { items: unknown[] }
    const url = '/pos/shifts?status=open&mine=true'
    expect((await store.owner<Page>('GET', url)).data.items).toEqual([])
    expect((await cashier<Page>('GET', url)).data.items).toHaveLength(1)
  })
})
