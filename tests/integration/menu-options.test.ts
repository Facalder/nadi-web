import { and, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { dailySalesRollups } from '@/server/db/schema'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

type Owner = Awaited<ReturnType<typeof createStore>>['owner']
type Product = { id: string; stockQty: number; optionGroupIds: string[] }
type Group = {
  id: string
  productCount: number
  options: Array<{ id: string; name: string; availableQty: number | null }>
}
type Transaction = {
  id: string
  subtotalIdr: number
  items: Array<{
    qty: number
    unitPriceIdr: number
    unitCostIdr: number
    note: string | null
    options: Array<{ groupName: string; name: string; priceDeltaIdr: number }>
  }>
}

const plain = { ingredientId: null, ingredientQty: null, isActive: true }

beforeAll(prepareTestDatabase)

async function createMenu(owner: Owner) {
  const milk = await owner<Product>('POST', '/catalog/products', {
    name: 'Susu Segar',
    itemType: 'raw_material',
    unit: 'ml',
    sellPriceIdr: 0,
    costPriceIdr: 20,
    stockQty: 1000
  })
  const size = await owner<Group>('POST', '/catalog/option-groups', {
    name: 'Ukuran',
    minSelect: 1,
    maxSelect: 1,
    options: [
      { ...plain, name: 'Regular', priceDeltaIdr: 0 },
      {
        name: 'Large',
        priceDeltaIdr: 5000,
        isActive: true,
        ingredientId: milk.data.id,
        ingredientQty: 50
      }
    ]
  })
  const latte = await owner<Product>('POST', '/catalog/products', {
    name: 'Latte',
    sellPriceIdr: 20000,
    costPriceIdr: 8000,
    ingredients: [{ ingredientId: milk.data.id, qtyRequired: 150 }],
    optionGroupIds: [size.data.id]
  })
  const optionId = (name: string) => size.data.options.find((item) => item.name === name)?.id ?? ''
  return { milk: milk.data, size: size.data, latte: latte.data, optionId }
}

function pay(owner: Owner, items: unknown[], amountPaidIdr = 500000) {
  return owner<Transaction>('POST', '/pos/transactions', {
    paymentMethod: 'qris',
    amountPaidIdr,
    items
  })
}

describe('menu options', () => {
  it('menghitung harga, modal, dan stok bahan tiap varian lalu memulihkannya saat batal', async () => {
    const { owner, workspaceId } = await createStore()
    const { milk, latte, optionId } = await createMenu(owner)
    const sale = await pay(owner, [
      { productId: latte.id, qty: 1, optionIds: [optionId('Regular')] },
      { productId: latte.id, qty: 2, optionIds: [optionId('Large')], note: 'Tanpa gula' }
    ])
    expect(sale.status).toBe(201)
    expect(sale.data.subtotalIdr).toBe(70000)
    const large = sale.data.items.find((item) => item.qty === 2)
    expect(large).toMatchObject({
      unitPriceIdr: 25000,
      unitCostIdr: 9000,
      note: 'Tanpa gula',
      options: [{ groupName: 'Ukuran', name: 'Large', priceDeltaIdr: 5000 }]
    })
    const stock = () => owner<Product>('GET', `/catalog/products/${milk.id}`)
    expect((await stock()).data.stockQty).toBe(1000 - 3 * 150 - 2 * 50)

    const rollup = () =>
      createDbClient(testBindings.DB)
        .select({
          unitsSold: dailySalesRollups.unitsSold,
          netRevenueIdr: dailySalesRollups.netRevenueIdr,
          cogsIdr: dailySalesRollups.cogsIdr,
          txCount: dailySalesRollups.txCount
        })
        .from(dailySalesRollups)
        .where(
          and(
            eq(dailySalesRollups.workspaceId, workspaceId),
            eq(dailySalesRollups.productId, latte.id)
          )
        )
    expect(await rollup()).toEqual([
      { unitsSold: 3, netRevenueIdr: 70000, cogsIdr: 26000, txCount: 1 }
    ])

    await owner('POST', `/pos/transactions/${sale.data.id}/void`, { reason: 'Salah pesan' })
    expect((await stock()).data.stockQty).toBe(1000)
    expect(await rollup()).toEqual([{ unitsSold: 0, netRevenueIdr: 0, cogsIdr: 0, txCount: 0 }])
  })

  it('menolak pilihan yang kurang, berlebih, atau bukan milik menu', async () => {
    const { owner } = await createStore()
    const { latte, optionId } = await createMenu(owner)
    const other = await createMenu((await createStore('Toko Lain')).owner)
    const attempts = [
      [],
      [optionId('Regular'), optionId('Large')],
      [optionId('Regular'), other.optionId('Large')]
    ]
    for (const optionIds of attempts) {
      const sale = await pay(owner, [{ productId: latte.id, qty: 1, optionIds }])
      expect(sale.status).toBe(400)
      expect(sale.error?.code).toBe('MENU_OPTION_INVALID')
    }
  })

  it('mempertahankan id saat diubah dan menolak pilihan yang sudah dihapus', async () => {
    const { owner } = await createStore()
    const { size, latte, optionId } = await createMenu(owner)
    const updated = await owner<Group>('PUT', `/catalog/option-groups/${size.id}`, {
      name: 'Ukuran gelas',
      minSelect: 1,
      maxSelect: 1,
      options: [
        { ...plain, id: optionId('Regular'), name: 'Reguler', priceDeltaIdr: 1000 },
        { ...plain, name: 'Jumbo', priceDeltaIdr: 9000 }
      ]
    })
    expect(updated.data.options.map((item) => item.name)).toEqual(['Reguler', 'Jumbo'])
    expect(updated.data.options[0]?.id).toBe(optionId('Regular'))
    const gone = await pay(owner, [{ productId: latte.id, qty: 1, optionIds: [optionId('Large')] }])
    expect(gone.status).toBe(400)
    const invalid = await owner('PUT', `/catalog/option-groups/${size.id}`, {
      name: 'Ukuran',
      minSelect: 2,
      maxSelect: 1,
      options: [{ ...plain, name: 'Reguler', priceDeltaIdr: 0 }]
    })
    expect(invalid.status).toBe(422)
  })

  it('menahan penghapusan bahan pilihan dan memulihkan grup dari sampah', async () => {
    const store = await createStore()
    const { owner } = store
    const { milk, size, latte } = await createMenu(owner)
    await owner('PATCH', `/catalog/products/${latte.id}`, { ingredients: [] })
    const blocked = await owner('DELETE', `/catalog/products/${milk.id}`)
    expect(blocked.status).toBe(409)
    expect(blocked.error?.message).toContain('Large')

    const cashier = await createCashier(store)
    expect((await cashier('GET', '/catalog/option-groups')).status).toBe(200)
    expect((await cashier('DELETE', `/catalog/option-groups/${size.id}`)).status).toBe(403)

    expect((await owner('DELETE', `/catalog/option-groups/${size.id}`)).status).toBe(200)
    const product = () => owner<Product>('GET', `/catalog/products/${latte.id}`)
    expect((await product()).data.optionGroupIds).toEqual([])
    const trash = await owner<{ items: Array<{ id: string; entityId: string }> }>('GET', '/trash')
    const entry = trash.data.items.find((item) => item.entityId === size.id)
    expect((await owner('POST', `/trash/${entry?.id}/restore`)).status).toBe(200)
    expect((await product()).data.optionGroupIds).toEqual([size.id])
  })
})
