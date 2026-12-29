import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

describe('Rancangan menu awal F&B lainnya', () => {
  let store: Awaited<ReturnType<typeof createStore>>

  beforeAll(async () => {
    await prepareTestDatabase()
    store = await createStore('Kedai Dimsum Uji')
  })

  it('POST /workspaces/starter-draft mengembalikan 200 dengan items valid walau tanpa API key', async () => {
    const res = await store.owner<{
      businessLabel: string
      source: 'ai' | 'fallback'
      items: Array<{ sku: string; name: string }>
    }>('POST', '/workspaces/starter-draft', {
      businessTypeLabel: 'Kedai Dimsum',
      workspaceName: 'Dimsum Barokah'
    })
    expect(res.status).toBe(200)
    expect(res.data.businessLabel).toBe('Kedai Dimsum')
    expect(res.data.items.length).toBeGreaterThan(0)
  })

  it('POST /workspaces/starter-draft menolak label kurang dari 2 karakter', async () => {
    const res = await store.owner('POST', '/workspaces/starter-draft', {
      businessTypeLabel: 'A'
    })
    expect(res.status).toBe(422)
  })

  it('POST /catalog/products/seed-starter menyimpan customItems untuk other_fnb', async () => {
    const patched = await store.owner('PATCH', '/workspaces/current', {
      businessType: 'other_fnb',
      businessTypeLabel: 'Kedai Dimsum'
    })
    expect(patched.status).toBe(200)

    const seeded = await store.owner<{ insertedCount: number; skippedCount: number }>(
      'POST',
      '/catalog/products/seed-starter',
      {
        excludeSkus: ['ES-LECI'],
        customItems: [
          {
            sku: 'DIMSUM-ORI',
            name: 'Dimsum Ayam Original',
            category: 'Dimsum',
            itemType: 'finished_good',
            unit: 'porsi',
            requiresKitchen: true,
            sellPriceIdr: 20000,
            costPriceIdr: 9000,
            stockQty: 30,
            minStockThreshold: 8
          },
          {
            sku: 'ES-LECI',
            name: 'Es Teh Leci',
            category: 'Minuman',
            itemType: 'finished_good',
            unit: 'pcs',
            requiresKitchen: true,
            sellPriceIdr: 10000,
            costPriceIdr: 3500,
            stockQty: 40,
            minStockThreshold: 10
          }
        ]
      }
    )
    expect(seeded.status).toBe(201)
    expect(seeded.data).toEqual({ insertedCount: 1, skippedCount: 1 })
  })
})
