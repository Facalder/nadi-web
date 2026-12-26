import { applyD1Migrations } from 'cloudflare:test'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

type Category = { id: string; name: string; productCount: number }
type Product = { id: string; category: string; catalogVersion: number }

describe('Migrasi kategori barang', () => {
  it('menggabungkan nama yang hanya beda huruf atau spasi dan menyamakan data barang', async () => {
    const migrations = testBindings.TEST_MIGRATIONS
    const splitAt = migrations.findIndex((item) => item.name.startsWith('0007'))
    await applyD1Migrations(testBindings.DB, migrations.slice(0, splitAt))
    const db = testBindings.DB
    await db.batch([
      db.prepare("INSERT INTO user (id, name, email) VALUES ('u1', 'Budi', 'budi@nadi.test')"),
      ...['w1', 'w2'].map((id) =>
        db
          .prepare(
            "INSERT INTO workspaces (id, owner_id, name, slug, business_type) VALUES (?, 'u1', 'Toko', ?, 'coffee_shop')"
          )
          .bind(id, id)
      ),
      ...[
        ['p1', 'w1', 'Minuman'],
        ['p2', 'w1', ' Minuman '],
        ['p3', 'w1', 'MINUMAN'],
        ['p4', 'w1', 'umum'],
        ['p5', 'w1', ''],
        ['p6', 'w2', 'MINUMAN']
      ].map((row) =>
        db
          .prepare(
            "INSERT INTO products (id, workspace_id, category, name) VALUES (?, ?, ?, 'Barang')"
          )
          .bind(...row)
      )
    ])

    await applyD1Migrations(db, migrations)

    const categories = await db
      .prepare(
        'SELECT id, workspace_id AS ws, name FROM product_categories ORDER BY ws, sort_order'
      )
      .all<{ id: string; ws: string; name: string }>()
    expect(categories.results.map((row) => [row.ws, row.name])).toEqual([
      ['w1', 'Minuman'],
      ['w1', 'Umum'],
      ['w2', 'MINUMAN']
    ])
    for (const row of categories.results) {
      expect(row.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
      )
    }
    const items = await db
      .prepare('SELECT category FROM products ORDER BY id')
      .all<{ category: string }>()
    expect(items.results.map((row) => row.category)).toEqual([
      'Minuman',
      'Minuman',
      'Minuman',
      'Umum',
      'Umum',
      'MINUMAN'
    ])
  })
})

describe('Kategori barang', () => {
  beforeAll(prepareTestDatabase)

  it('mendaftarkan kategori dari barang, lalu mengganti nama dan mengurutkannya', async () => {
    const { owner } = await createStore()
    const first = await owner<Product>('POST', '/catalog/products', {
      name: 'Es Teh',
      category: 'Minuman',
      sellPriceIdr: 5000
    })
    const second = await owner<Product>('POST', '/catalog/products', {
      name: 'Kopi',
      category: ' minuman ',
      sellPriceIdr: 8000
    })
    expect(second.data.category).toBe('Minuman')

    const food = await owner<Category>('POST', '/catalog/categories', { name: 'Makanan' })
    expect(food.status).toBe(201)
    const duplicate = await owner('POST', '/catalog/categories', { name: 'MAKANAN' })
    expect(duplicate).toMatchObject({ status: 409, error: { code: 'CATEGORY_NAME_CONFLICT' } })

    const list = (await owner<Category[]>('GET', '/catalog/categories')).data
    expect(list.map((item) => [item.name, item.productCount])).toEqual([
      ['Minuman', 2],
      ['Makanan', 0]
    ])

    const renamed = await owner('PATCH', `/catalog/categories/${list[0].id}`, {
      name: 'Kopi & Teh'
    })
    expect(renamed.status).toBe(200)
    const after = await owner<Product>('GET', `/catalog/products/${first.data.id}`)
    expect(after.data).toMatchObject({ category: 'Kopi & Teh', catalogVersion: 2 })

    const reordered = await owner<Category[]>('PUT', '/catalog/categories/order', {
      categoryIds: [list[1].id, list[0].id]
    })
    expect(reordered.data.map((item) => item.name)).toEqual(['Makanan', 'Kopi & Teh'])
    const stale = await owner('PUT', '/catalog/categories/order', { categoryIds: [list[0].id] })
    expect(stale.status).toBe(409)
  })

  it('memindahkan barang ke Umum saat dihapus dan memulihkan kategori dari Sampah', async () => {
    const { owner } = await createStore()
    const product = await owner<Product>('POST', '/catalog/products', {
      name: 'Donat',
      category: 'Camilan',
      sellPriceIdr: 7000
    })
    const [snack] = (await owner<Category[]>('GET', '/catalog/categories')).data
    const removed = await owner('DELETE', `/catalog/categories/${snack.id}`)
    expect(removed).toMatchObject({ status: 200, data: { movedProductCount: 1 } })
    const moved = await owner<Product>('GET', `/catalog/products/${product.data.id}`)
    expect(moved.data.category).toBe('Umum')

    const [general] = (await owner<Category[]>('GET', '/catalog/categories')).data
    expect(general.name).toBe('Umum')
    expect((await owner('DELETE', `/catalog/categories/${general.id}`)).status).toBe(400)
    expect(
      (await owner('PATCH', `/catalog/categories/${general.id}`, { name: 'Lain' })).status
    ).toBe(400)

    const trash = await owner<{ items: Array<{ id: string; entityType: string }> }>('GET', '/trash')
    const entry = trash.data.items.find((item) => item.entityType === 'product_category')
    expect((await owner('POST', `/trash/${entry?.id}/restore`)).status).toBe(200)
    const names = (await owner<Category[]>('GET', '/catalog/categories')).data.map((c) => c.name)
    expect(names.toSorted()).toEqual(['Camilan', 'Umum'])
  })

  it('menolak kasir dan toko lain', async () => {
    const store = await createStore('Toko A')
    const other = await createStore('Toko B')
    const cashier = await createCashier(store)
    const created = await store.owner<Category>('POST', '/catalog/categories', { name: 'Kopi' })
    expect((await cashier('GET', '/catalog/categories')).status).toBe(200)
    expect((await cashier('POST', '/catalog/categories', { name: 'Teh' })).status).toBe(403)
    const path = `/catalog/categories/${created.data.id}`
    expect((await other.owner('PATCH', path, { name: 'Curi' })).status).toBe(404)
    expect((await other.owner('DELETE', path)).status).toBe(404)
  })
})
