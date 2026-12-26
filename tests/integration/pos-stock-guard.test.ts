import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

beforeAll(prepareTestDatabase)

type Client = Awaited<ReturnType<typeof createStore>>['owner']
type Product = { id: string; stockQty: number }
type Shortage = {
  productId: string
  name: string
  available: number
  needed: number
  menuIds: string[]
}

async function addProduct(owner: Client, body: Record<string, unknown>): Promise<string> {
  const created = await owner<Product>('POST', '/catalog/products', {
    sellPriceIdr: 10000,
    ...body
  })
  return created.data.id
}

async function stockOf(owner: Client, id: string): Promise<number | undefined> {
  const list = await owner<{ items: Product[] }>('GET', '/catalog/products')
  return list.data.items.find((item) => item.id === id)?.stockQty
}

function sell(owner: Client, items: Array<{ productId: string; qty: number }>) {
  return owner('POST', '/pos/transactions', {
    paymentMethod: 'qris',
    amountPaidIdr: 1000000,
    items
  })
}

async function createSharedMilkMenus(owner: Client) {
  const milk = await addProduct(owner, {
    name: 'Susu Uji',
    itemType: 'raw_material',
    unit: 'ml',
    sellPriceIdr: 0,
    stockQty: 300
  })
  const latte = await addProduct(owner, {
    name: 'Latte Uji',
    ingredients: [{ ingredientId: milk, qtyRequired: 200 }]
  })
  const flat = await addProduct(owner, {
    name: 'Flat White Uji',
    ingredients: [{ ingredientId: milk, qtyRequired: 150 }]
  })
  return { milk, latte, flat }
}

describe('Penjagaan stok saat menjual', () => {
  it('menolak pesanan yang melebihi stok tanpa mengubah data', async () => {
    const { owner } = await createStore()
    const id = await addProduct(owner, { name: 'Roti Uji', stockQty: 1 })
    const result = await sell(owner, [{ productId: id, qty: 2 }])
    expect(result.status).toBe(409)
    expect(result.error?.code).toBe('INSUFFICIENT_STOCK')
    expect(result.error?.message).toContain('Roti Uji')
    expect(await stockOf(owner, id)).toBe(1)
  })

  it('menghitung bahan bersama dari seluruh keranjang', async () => {
    const { owner } = await createStore()
    const { milk, latte, flat } = await createSharedMilkMenus(owner)
    const result = await sell(owner, [
      { productId: latte, qty: 1 },
      { productId: flat, qty: 1 }
    ])
    expect(result.status).toBe(409)
    expect(result.error?.message).toContain('Susu Uji')
    expect(await stockOf(owner, milk)).toBe(300)
  })

  it('hanya menjual porsi terakhir sekali saat dua kasir bersamaan', async () => {
    const { owner } = await createStore()
    const id = await addProduct(owner, { name: 'Porsi Terakhir', stockQty: 1 })
    const results = await Promise.all([1, 2].map(() => sell(owner, [{ productId: id, qty: 1 }])))
    expect(results.map((result) => result.status).sort()).toEqual([201, 409])
    expect(results.find((result) => result.status === 409)?.error?.code).toBe('INSUFFICIENT_STOCK')
    expect(await stockOf(owner, id)).toBe(0)
  })

  it('melaporkan kekurangan sebelum uang diterima tanpa mencatat apa pun', async () => {
    const { owner } = await createStore()
    const { latte, flat } = await createSharedMilkMenus(owner)
    const short = await owner<{ shortages: Shortage[] }>('POST', '/pos/checkout/check', {
      items: [
        { productId: latte, qty: 1 },
        { productId: flat, qty: 1 }
      ]
    })
    expect(short.status).toBe(200)
    expect(short.data.shortages).toMatchObject([{ name: 'Susu Uji', available: 300, needed: 350 }])
    expect(short.data.shortages[0]?.menuIds.sort()).toEqual([latte, flat].sort())

    const fine = await owner<{ shortages: Shortage[] }>('POST', '/pos/checkout/check', {
      items: [{ productId: latte, qty: 1 }]
    })
    expect(fine.data.shortages).toEqual([])
    const sales = await owner<{ items: unknown[] }>('GET', '/pos/transactions')
    expect(sales.data.items).toEqual([])
  })

  it('menolak pengurangan stok manual sampai di bawah nol', async () => {
    const { owner } = await createStore()
    const id = await addProduct(owner, { name: 'Gelas Uji', stockQty: 3 })
    const rejected = await owner('POST', `/catalog/products/${id}/stock-adjust`, {
      qtyDelta: -4,
      reason: 'Salah hitung'
    })
    expect(rejected.status).toBe(409)
    expect(rejected.error?.code).toBe('INSUFFICIENT_STOCK')
    expect(await stockOf(owner, id)).toBe(3)
  })
})
