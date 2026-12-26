import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { user } from '@/server/db/schema'
import { loadActor } from '../support/chat-fixture'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

type SearchResult = {
  query: string
  intent: string
  groups: Array<{
    domain: string
    label: string
    items: Array<{ id: string; title: string; subtitle: string; queryParam: string }>
  }>
}

type AdminSearchResult = {
  query: string
  workspaces: Array<{ id: string; name: string; slug: string; ownerEmail: string }>
  users: Array<{ id: string; name: string; email: string }>
}

type WorkspacePage = {
  items: Array<{ id: string; name: string; slug: string }>
}

beforeAll(prepareTestDatabase)

describe('Pencarian global owner dan admin', () => {
  it('mendukung multi-token dan mengisolasi hasil antartoko secara ketat', async () => {
    const storeA = await createStore('Kedai Senja Search')
    const storeB = await createStore('Kedai Pagi Search')

    const createdA = await storeA.owner('POST', '/catalog/products', {
      name: 'Es Susu Kopi Aren',
      sku: 'KOP-AREN-1',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'porsi',
      sellPriceIdr: 24000,
      costPriceIdr: 10000,
      stockQty: 15,
      minStockThreshold: 5
    })
    expect(createdA.status).toBe(201)
    const createdB = await storeB.owner('POST', '/catalog/products', {
      name: 'Es Susu Kopi Rahasia',
      sku: 'KOP-SECRET-9',
      category: 'Minuman',
      itemType: 'finished_good',
      unit: 'porsi',
      sellPriceIdr: 30000,
      costPriceIdr: 12000,
      stockQty: 10,
      minStockThreshold: 2
    })
    expect(createdB.status).toBe(201)

    const hitA = await storeA.owner<SearchResult>('GET', '/search?q=es%20kopi')
    expect(hitA.status).toBe(200)
    const productGroup = hitA.data.groups.find((g) => g.domain === 'products')
    expect(productGroup?.items.map((i) => i.title)).toContain('Es Susu Kopi Aren')
    expect(productGroup?.items.map((i) => i.title)).not.toContain('Es Susu Kopi Rahasia')

    const tooShort = await storeA.owner('GET', '/search?q=a')
    expect(tooShort.status).toBe(422)
  })

  it('membatasi /admin/search dan /admin/workspaces?q hanya untuk super_admin', async () => {
    const regular = await createStore('Toko Reguler Search')
    const adminStore = await createStore('Kedai Nusantara Unik')
    const adminActor = await loadActor(adminStore)

    const forbidden = await regular.owner('GET', '/admin/search?q=nusantara')
    expect(forbidden.status).toBe(403)

    await createDbClient(testBindings.DB!)
      .update(user)
      .set({ role: 'super_admin' })
      .where(eq(user.id, adminActor.userId))

    const adminHit = await adminStore.owner<AdminSearchResult>(
      'GET',
      '/admin/search?q=nusantara%20unik'
    )
    expect(adminHit.status).toBe(200)
    expect(adminHit.data.workspaces.some((w) => w.name === 'Kedai Nusantara Unik')).toBe(true)

    const filteredList = await adminStore.owner<WorkspacePage>(
      'GET',
      '/admin/workspaces?q=nusantara%20unik'
    )
    expect(filteredList.status).toBe(200)
    expect(filteredList.data.items.some((w) => w.name === 'Kedai Nusantara Unik')).toBe(true)
    expect(filteredList.data.items.some((w) => w.name === 'Toko Reguler Search')).toBe(false)
  })
})
