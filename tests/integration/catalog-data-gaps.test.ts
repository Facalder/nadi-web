import { desc, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import { createDbClient } from '@/server/db/client'
import { products, stockMovements } from '@/server/db/schema'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

type Product = { id: string; costPriceIdr: number | null; stockQty: number }
type Transaction = { id: string; totalIdr: number; items: Array<{ unitCostIdr: number | null }> }

beforeAll(prepareTestDatabase)

describe('catalog data gaps', () => {
  it('menyimpan alasan perubahan stok', async () => {
    const { owner } = await createStore()
    const product = await owner<Product>('POST', '/catalog/products', {
      name: 'Susu Segar',
      sellPriceIdr: 0,
      stockQty: 10
    })
    const adjusted = await owner('POST', `/catalog/products/${product.data.id}/stock-adjust`, {
      qtyDelta: -2,
      reason: 'Tumpah di dapur'
    })
    expect(adjusted.status).toBe(200)
    const rows = await createDbClient(testBindings.DB)
      .select({ note: stockMovements.note, qtyDelta: stockMovements.qtyDelta })
      .from(stockMovements)
      .where(eq(stockMovements.productId, product.data.id))
      .orderBy(desc(stockMovements.createdAt))
    expect(rows).toContainEqual({ note: 'Tumpah di dapur', qtyDelta: -2 })
  })

  it('menyembunyikan harga modal dari kasir di katalog dan transaksi', async () => {
    const store = await createStore()
    const cashier = await createCashier(store)
    const product = await store.owner<Product>('POST', '/catalog/products', {
      name: 'Kopi Hitam',
      sellPriceIdr: 15000,
      costPriceIdr: 5000,
      stockQty: 10
    })
    expect(product.data.costPriceIdr).toBe(5000)
    const list = await cashier<{ items: Product[] }>('GET', '/catalog/products')
    expect(list.data.items[0]?.costPriceIdr).toBeNull()

    const sale = await cashier<Transaction>('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      amountPaidIdr: 15000,
      items: [{ productId: product.data.id, qty: 1 }]
    })
    expect(sale.status).toBe(201)
    expect(sale.data.items[0]?.unitCostIdr).toBeNull()
    const seen = await store.owner<Transaction>('GET', `/pos/transactions/${sale.data.id}`)
    expect(seen.data.items[0]?.unitCostIdr).toBe(5000)
  })

  it('menolak penjualan bahan baku', async () => {
    const { owner } = await createStore()
    const milk = await owner<Product>('POST', '/catalog/products', {
      name: 'Susu Segar',
      itemType: 'raw_material',
      sellPriceIdr: 1000,
      stockQty: 10
    })
    const sale = await owner('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      amountPaidIdr: 1000,
      items: [{ productId: milk.data.id, qty: 1 }]
    })
    expect(sale.status).toBe(400)
  })

  it('menerima pesanan berisi banyak menu berbeda', async () => {
    const { owner } = await createStore()
    const ids: string[] = []
    for (let index = 0; index < 20; index += 1) {
      const product = await owner<Product>('POST', '/catalog/products', {
        name: `Menu ${index}`,
        sellPriceIdr: 1000,
        stockQty: 5
      })
      ids.push(product.data.id)
    }
    const sale = await owner<Transaction>('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      amountPaidIdr: 20000,
      items: ids.map((productId) => ({ productId, qty: 1 }))
    })
    expect(sale.error).toBeUndefined()
    expect(sale.data.items).toHaveLength(20)
    const voided = await owner('POST', `/pos/transactions/${sale.data.id}/void`, {
      reason: 'Salah pesan'
    })
    expect(voided.error).toBeUndefined()
  })

  it('memuat satu halaman penuh berisi 100 barang', async () => {
    const { owner, workspaceId } = await createStore()
    const db = createDbClient(testBindings.DB)
    const rows = Array.from({ length: 101 }, (_, index) => ({
      workspaceId,
      name: `Menu ${index}`,
      sellPriceIdr: 1000
    }))
    for (const stmt of buildInsertStatements(db, products, rows)) await db.batch([stmt])
    const page = await owner<{ items: Product[]; hasMore: boolean }>(
      'GET',
      '/catalog/products?limit=100'
    )
    expect(page.data.items).toHaveLength(100)
    expect(page.data.hasMore).toBe(true)
  })
})
