import { beforeAll, describe, expect, it } from 'vitest'
import {
  compareSupplierOffers,
  searchNearbySuppliers
} from '@/server/modules/catalog/catalog-discovery.service'
import { supplierSearchSchema } from '@/shared/supplier-discovery'
import { addProduct, chat, createStore, loadActor, scriptedModel } from '../support/chat-fixture'
import { prepareTestDatabase, testBindings } from '../support/store-fixture'

const places = {
  elements: [
    { type: 'node', id: 2, lat: -6.25, lon: 106.8, tags: { name: 'Grosir Jauh' } },
    { type: 'node', id: 1, lat: -6.201, lon: 106.8, tags: { name: 'Grosir Dekat' } }
  ]
}

const fakeMap = (async () => Response.json(places)) as unknown as typeof fetch
const brokenMap = (async () => new Response('', { status: 503 })) as unknown as typeof fetch
const here = supplierSearchSchema.parse({
  latitude: -6.200123,
  longitude: 106.800456,
  saveAsStoreLocation: true
})

beforeAll(prepareTestDatabase)

describe('Cari distributor', () => {
  it('mengurutkan grosir terdekat dan membulatkan lokasi', async () => {
    const actor = await loadActor(await createStore('Kedai Lokasi'))

    const result = await searchNearbySuppliers(actor, here, testBindings, { fetchImpl: fakeMap })

    expect(result.origin).toEqual({ latitude: -6.2, longitude: 106.8 })
    expect(result.nearby.map((item) => item.name)).toEqual(['Grosir Dekat', 'Grosir Jauh'])
  })

  it('tetap menjawab saat OpenStreetMap gagal', async () => {
    const actor = await loadActor(await createStore('Kedai Putus'))
    const elsewhere = supplierSearchSchema.parse({ latitude: -7.5, longitude: 110.1 })

    const result = await searchNearbySuppliers(actor, elsewhere, testBindings, {
      fetchImpl: brokenMap
    })

    expect(result.nearby).toEqual([])
    expect(result.notice).toContain('OpenStreetMap')
  })

  it('menaruh harga termurah di atas dan yang tanpa harga di bawah', async () => {
    const store = await createStore('Kedai Harga')
    const actor = await loadActor(store)
    const productId = await addProduct(store, 'SUSU-01', 'Susu Segar')
    const ids: string[] = []
    for (const name of ['Toko Mahal', 'Toko Murah', 'Toko Kosong']) {
      const created = await store.owner<{ id: string }>('POST', '/catalog/suppliers', { name })
      ids.push(created.data.id)
    }
    for (const [index, unitPriceIdr] of [15000, 9000].entries()) {
      const saved = await store.owner('POST', '/catalog/suppliers/prices', {
        supplierId: ids[index],
        productId,
        unitPriceIdr
      })
      expect(saved.status).toBe(201)
    }

    const offers = await compareSupplierOffers(actor, productId, testBindings)

    expect(offers.map((item) => item.supplierName)).toEqual([
      'Toko Murah',
      'Toko Mahal',
      'Toko Kosong'
    ])
  })

  it('memberi asisten data grosir terdekat tanpa koordinat', async () => {
    const actor = await loadActor(await createStore('Kedai Asisten'))
    await searchNearbySuppliers(actor, here, testBindings, { fetchImpl: fakeMap })
    const prompts: string[] = []

    await chat(actor, 'cari distributor terdekat', {
      ...scriptedModel([{ reply: 'Ini pilihannya.' }], prompts),
      discovery: { fetchImpl: fakeMap }
    })

    expect(prompts[0]).toContain('Grosir Dekat')
    expect(prompts[0]).not.toContain('106.8,')
  })
})
