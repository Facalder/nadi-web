import { applyD1Migrations } from 'cloudflare:test'
import { beforeAll, describe, expect, it } from 'vitest'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

type Category = { id: string; name: string; itemType: string; productCount: number }
type Product = { id: string; category: string; itemType: string; catalogVersion: number }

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

  it('mem-backfill item_type kategori bahan pada migrasi 0029 tanpa memindahkan kategori campuran', async () => {
    const migrations = testBindings.TEST_MIGRATIONS
    const splitAt = migrations.findIndex((item) => item.name.startsWith('0029'))
    const db = testBindings.DB
    await db.prepare("DELETE FROM d1_migrations WHERE name LIKE '0029%'").run()
    await db.prepare('DROP INDEX IF EXISTS idx_product_categories_ws_type_sort_active').run()
    await db.prepare('ALTER TABLE product_categories DROP COLUMN item_type').run()
    await db.batch([
      db.prepare(
        "INSERT OR IGNORE INTO user (id, name, email) VALUES ('u9', 'Budi', 'budi9@nadi.test')"
      ),
      db.prepare(
        "INSERT OR IGNORE INTO workspaces (id, owner_id, name, slug, business_type) VALUES ('w9', 'u9', 'Toko 9', 'toko-9', 'coffee_shop')"
      ),
      db.prepare(
        "INSERT INTO products (id, workspace_id, category, item_type, name) VALUES ('m1', 'w9', 'Minuman', 'finished_good', 'Kopi')"
      ),
      db.prepare(
        "INSERT INTO products (id, workspace_id, category, item_type, name) VALUES ('r1', 'w9', 'Kemasan', 'raw_material', 'Gelas')"
      ),
      db.prepare(
        "INSERT INTO products (id, workspace_id, category, item_type, name) VALUES ('r2', 'w9', 'Campur', 'raw_material', 'Bubuk')"
      ),
      db.prepare(
        "INSERT INTO products (id, workspace_id, category, item_type, name) VALUES ('m2', 'w9', 'Campur', 'finished_good', 'Es Cokelat')"
      ),
      db.prepare(
        "INSERT INTO product_categories (id, workspace_id, name, sort_order) VALUES ('c1', 'w9', 'Minuman', 0), ('c2', 'w9', 'Kemasan', 1), ('c3', 'w9', 'Campur', 2), ('c4', 'w9', 'Bahan Baku', 3), ('c5', 'w9', 'Umum', 4)"
      )
    ])
    await applyD1Migrations(db, migrations.slice(splitAt))
    const rows = await db
      .prepare(
        "SELECT name, item_type AS itemType FROM product_categories WHERE workspace_id = 'w9' ORDER BY sort_order"
      )
      .all<{ name: string; itemType: string }>()
    expect(rows.results).toEqual([
      { name: 'Minuman', itemType: 'finished_good' },
      { name: 'Kemasan', itemType: 'raw_material' },
      { name: 'Campur', itemType: 'finished_good' },
      { name: 'Bahan Baku', itemType: 'raw_material' },
      { name: 'Umum', itemType: 'finished_good' }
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

describe('Pemisahan kategori menu dan bahan', () => {
  beforeAll(prepareTestDatabase)

  it('memisahkan kategori menu dan kategori bahan termasuk saat hapus, urut, dan arsip', async () => {
    const { owner } = await createStore()
    const raw = await owner<Product>('POST', '/catalog/products', {
      name: 'Gelas 16oz',
      category: 'Kemasan',
      itemType: 'raw_material',
      sellPriceIdr: 0
    })
    const archivedMenu = await owner<Product>('POST', '/catalog/products', {
      name: 'Menu Lama',
      category: 'Minuman',
      sellPriceIdr: 12000
    })
    await owner('POST', '/catalog/products/batch', {
      action: 'archive',
      ids: [archivedMenu.data.id]
    })
    await owner<Category>('POST', '/catalog/categories', {
      name: 'Sirup',
      itemType: 'raw_material'
    })

    const menuCats = (await owner<Category[]>('GET', '/catalog/categories?itemType=finished_good'))
      .data
    const rawCats = (await owner<Category[]>('GET', '/catalog/categories?itemType=raw_material'))
      .data
    expect(menuCats.map((c) => [c.name, c.itemType, c.productCount])).toEqual([
      ['Minuman', 'finished_good', 0]
    ])
    expect(rawCats.map((c) => [c.name, c.itemType, c.productCount])).toEqual([
      ['Kemasan', 'raw_material', 1],
      ['Sirup', 'raw_material', 0]
    ])

    const reorderRaw = await owner<Category[]>('PUT', '/catalog/categories/order', {
      itemType: 'raw_material',
      categoryIds: [rawCats[1].id, rawCats[0].id]
    })
    expect(reorderRaw.data.map((c) => c.name)).toEqual(['Sirup', 'Kemasan'])

    const removed = await owner<{ movedProductCount: number; fallbackCategory: string }>(
      'DELETE',
      `/catalog/categories/${rawCats[0].id}`
    )
    expect(removed).toMatchObject({
      status: 200,
      data: { movedProductCount: 1, fallbackCategory: 'Bahan Baku' }
    })
    const movedRaw = await owner<Product>('GET', `/catalog/products/${raw.data.id}`)
    expect(movedRaw.data.category).toBe('Bahan Baku')

    const rawAfterDelete = (
      await owner<Category[]>('GET', '/catalog/categories?itemType=raw_material')
    ).data
    const defaultMat = rawAfterDelete.find((c) => c.name === 'Bahan Baku')
    expect(defaultMat).toBeTruthy()
    expect((await owner('DELETE', `/catalog/categories/${defaultMat?.id}`)).status).toBe(400)

    const batchRes = await owner('POST', '/catalog/products/batch', {
      action: 'update',
      ids: [raw.data.id],
      patch: { category: 'Perlengkapan' }
    })
    expect(batchRes.status).toBe(200)
    const afterBatch = await owner<Product>('GET', `/catalog/products/${raw.data.id}`)
    expect(afterBatch.data).toMatchObject({ category: 'Perlengkapan', catalogVersion: 3 })
    const rawAfterBatch = (
      await owner<Category[]>('GET', '/catalog/categories?itemType=raw_material')
    ).data
    expect(rawAfterBatch.some((c) => c.name === 'Perlengkapan')).toBe(true)
  })
})
