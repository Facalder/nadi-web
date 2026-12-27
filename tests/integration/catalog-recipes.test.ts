import { beforeAll, describe, expect, it } from 'vitest'
import { createCashier, createStore, prepareTestDatabase } from '../support/store-fixture'

type Product = { id: string; name: string; stockQty: number; availableQty: number }
type Movement = {
  movementType: string
  qtyDelta: number
  qtyAfter: number
  note: string | null
  actorName: string | null
}

beforeAll(prepareTestDatabase)

async function createLatte(owner: Awaited<ReturnType<typeof createStore>>['owner']) {
  const milk = await owner<Product>('POST', '/catalog/products', {
    name: 'Susu Segar',
    itemType: 'raw_material',
    unit: 'ml',
    sellPriceIdr: 0,
    stockQty: 1000
  })
  const beans = await owner<Product>('POST', '/catalog/products', {
    name: 'Biji Kopi',
    itemType: 'raw_material',
    unit: 'gram',
    sellPriceIdr: 0,
    stockQty: 60
  })
  const latte = await owner<Product>('POST', '/catalog/products', {
    name: 'Latte',
    sellPriceIdr: 25000,
    ingredients: [
      { ingredientId: milk.data.id, qtyRequired: 150 },
      { ingredientId: beans.data.id, qtyRequired: 18 }
    ]
  })
  return { milk: milk.data, beans: beans.data, latte: latte.data }
}

describe('recipes and stock history', () => {
  it('menghitung porsi tersedia dari bahan yang paling sedikit', async () => {
    const { owner } = await createStore()
    const { milk, latte } = await createLatte(owner)
    expect(latte).toMatchObject({ stockQty: 0, availableQty: 3 })

    const sale = await owner('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      amountPaidIdr: 25000,
      items: [{ productId: latte.id, qty: 1 }]
    })
    expect(sale.status).toBe(201)
    const list = await owner<{ items: Product[] }>('GET', '/catalog/products')
    const byName = new Map(list.data.items.map((item) => [item.name, item]))
    expect(byName.get('Latte')?.availableQty).toBe(2)
    expect(byName.get('Susu Segar')).toMatchObject({ stockQty: 850, availableQty: 850 })

    await owner('POST', `/catalog/products/${milk.id}/stock-adjust`, {
      qtyDelta: -50,
      reason: 'Tumpah'
    })
    const history = await owner<{ items: Movement[]; nextCursor: string | null }>(
      'GET',
      `/catalog/products/${milk.id}/stock-movements?limit=2`
    )
    expect(history.data.items).toMatchObject([
      { movementType: 'manual_adjustment', qtyDelta: -50, qtyAfter: 800, note: 'Tumpah' },
      { movementType: 'pos_recipe_sale', qtyDelta: -150, qtyAfter: 850, note: null }
    ])
    expect(history.data.items[0]?.actorName).toBe('Pemilik Uji')
    const older = await owner<{ items: Movement[] }>(
      'GET',
      `/catalog/products/${milk.id}/stock-movements?limit=2&cursor=${history.data.nextCursor}`
    )
    expect(older.data.items).toMatchObject([{ qtyDelta: 1000, qtyAfter: 1000 }])
  })

  it('menolak penghapusan bahan yang masih dipakai resep', async () => {
    const { owner } = await createStore()
    const { milk, latte } = await createLatte(owner)
    const blocked = await owner('DELETE', `/catalog/products/${milk.id}`)
    expect(blocked.status).toBe(409)
    expect(blocked.error?.code).toBe('INGREDIENT_IN_USE')
    expect(blocked.error?.message).toContain('Latte')

    await owner('PATCH', `/catalog/products/${latte.id}`, { ingredients: [] })
    expect((await owner('DELETE', `/catalog/products/${milk.id}`)).status).toBe(200)
  })

  it('membatasi riwayat stok untuk pengelola barang di toko yang sama', async () => {
    const store = await createStore()
    const other = await createStore('Toko Lain')
    const cashier = await createCashier(store)
    const { milk } = await createLatte(store.owner)
    const path = `/catalog/products/${milk.id}/stock-movements`
    expect((await cashier('GET', path)).status).toBe(403)
    expect((await other.owner('GET', path)).status).toBe(404)
  })
})
