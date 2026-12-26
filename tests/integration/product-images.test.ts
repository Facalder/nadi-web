import { and, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { products, trash } from '@/server/db/schema'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

type Product = { id: string; imageUrl: string | null; sellPriceIdr: number }

const newPhoto = () => `/api/v1/catalog/media/${crypto.randomUUID()}.webp`

beforeAll(prepareTestDatabase)

describe('satu foto untuk satu barang', () => {
  it('menolak foto barang lain saat menambah dan mengubah', async () => {
    const { owner } = await createStore()
    const photo = newPhoto()
    const add = (name: string, imageUrl: string | null) =>
      owner<Product>('POST', '/catalog/products', { name, sellPriceIdr: 1000, imageUrl })

    const latte = await add('Latte', photo)
    const duplicate = await add('Mocha', photo)
    expect(duplicate.status).toBe(409)
    expect(duplicate.error?.code).toBe('PRODUCT_IMAGE_CONFLICT')

    const mocha = await add('Mocha', null)
    const mochaPath = `/catalog/products/${mocha.data.id}`
    expect((await owner('PATCH', mochaPath, { imageUrl: photo })).status).toBe(409)
    expect((await owner('PATCH', mochaPath, { imageUrl: newPhoto() })).status).toBe(200)

    const lattePath = `/catalog/products/${latte.data.id}`
    expect((await owner('PATCH', lattePath, { imageUrl: photo, sellPriceIdr: 2000 })).status).toBe(
      200
    )
    expect((await owner('PATCH', lattePath, { imageUrl: null })).status).toBe(200)
    expect((await owner('PATCH', mochaPath, { imageUrl: photo })).status).toBe(200)
  })

  it('tetap bisa mengubah barang lama yang fotonya terlanjur sama', async () => {
    const { owner } = await createStore()
    const photo = newPhoto()
    await owner('POST', '/catalog/products', { name: 'Latte', sellPriceIdr: 1, imageUrl: photo })
    const mocha = await owner<Product>('POST', '/catalog/products', {
      name: 'Mocha',
      sellPriceIdr: 1
    })
    await createDbClient(testBindings.DB)
      .update(products)
      .set({ imageUrl: photo })
      .where(eq(products.id, mocha.data.id))
    const updated = await owner<Product>('PATCH', `/catalog/products/${mocha.data.id}`, {
      imageUrl: photo,
      sellPriceIdr: 5000
    })
    expect(updated.status).toBe(200)
    expect(updated.data.sellPriceIdr).toBe(5000)
  })

  it('tidak memulihkan barang yang fotonya sudah dipakai barang lain', async () => {
    const { owner } = await createStore()
    const body = { name: 'Latte', sellPriceIdr: 1000, imageUrl: newPhoto() }
    const first = await owner<Product>('POST', '/catalog/products', body)
    await owner('DELETE', `/catalog/products/${first.data.id}`)
    expect((await owner('POST', '/catalog/products', body)).status).toBe(201)
    const [entry] = await createDbClient(testBindings.DB)
      .select({ id: trash.id })
      .from(trash)
      .where(and(eq(trash.entityType, 'product'), eq(trash.entityId, first.data.id)))
    expect((await owner('POST', `/trash/${entry?.id}/restore`)).status).toBe(409)
  })
})
