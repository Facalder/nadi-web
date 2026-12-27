import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  send,
  testBindings
} from '../support/store-fixture'

type Store = Awaited<ReturnType<typeof createStore>>
type TrashList = { items: Array<{ id: string; entityId: string }> }
type Preview = {
  kind: 'image' | 'pdf' | 'table' | 'fields'
  fields: Array<{ label: string; value: string }>
  table: { columns: string[]; rows: string[][]; totalRows: number } | null
  fileUrl: string | null
}
type Detail = { id: string; displayName: string; preview: Preview }

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52
])

async function upload(store: Store, path: string, form: FormData): Promise<string> {
  const res = await createApiApp().request(
    `http://localhost:3000/api/v1${path}`,
    {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        cookie: store.cookie
      },
      body: form
    },
    testBindings
  )
  const body = (await res.json()) as { data: { id: string } }
  expect(body.data.id).toBeDefined()
  return body.data.id
}

async function trashIdOf(store: Store, entityId: string): Promise<string> {
  const list = await store.owner<TrashList>('GET', '/trash')
  const found = list.data.items.find((item) => item.entityId === entityId)
  expect(found).toBeDefined()
  return (found as { id: string }).id
}

async function trashedImage(store: Store): Promise<string> {
  const form = new FormData()
  form.set('file', new File([PNG_BYTES], 'menu.png', { type: 'image/png' }))
  form.set('category', 'product')
  const mediaId = await upload(store, '/media/upload', form)
  await store.owner('DELETE', `/media/${mediaId}`)
  return trashIdOf(store, mediaId)
}

describe('pratinjau isi Tempat Sampah', () => {
  beforeAll(prepareTestDatabase)

  it('menampilkan gambar yang dihapus tanpa disimpan di cache', async () => {
    const store = await createStore()
    const trashId = await trashedImage(store)

    const detail = await store.owner<Detail>('GET', `/trash/${trashId}`)
    expect(detail.data.preview.kind).toBe('image')
    expect(detail.data.preview.fileUrl).toBe(`/api/v1/trash/${trashId}/file`)

    const file = await send('GET', `/trash/${trashId}/file`, undefined, store.cookie)
    expect(file.status).toBe(200)
    expect(file.headers.get('content-type')).toBe('image/png')
    expect(file.headers.get('cache-control')).toContain('no-store')
    expect(file.headers.get('x-content-type-options')).toBe('nosniff')
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(PNG_BYTES)
  })

  it('menampilkan 20 baris pertama dari berkas impor', async () => {
    const store = await createStore()
    const lines = Array.from(
      { length: 30 },
      (_, index) => `Pelanggan ${index + 1},08120000${index}`
    )
    const form = new FormData()
    form.set('file', new File([`nama,telepon\n${lines.join('\n')}\n`], 'pelanggan.csv'))
    form.set('importType', 'customers')
    const importId = await upload(store, '/imports/upload', form)
    await store.owner('DELETE', `/imports/${importId}`)

    const detail = await store.owner<Detail>('GET', `/trash/${await trashIdOf(store, importId)}`)
    expect(detail.data.preview.kind).toBe('table')
    expect(detail.data.preview.table?.columns).toEqual(['nama', 'telepon'])
    expect(detail.data.preview.table?.rows).toHaveLength(20)
    expect(detail.data.preview.table?.totalRows).toBe(30)
  })

  it('menampilkan rincian berlabel tanpa ID untuk data lain', async () => {
    const store = await createStore()
    const product = await store.owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Es Teh',
      sku: 'ES-TEH',
      itemType: 'finished_good',
      unit: 'pcs',
      sellPriceIdr: 6000,
      stockQty: 0
    })
    await store.owner('DELETE', `/catalog/products/${product.data.id}`)

    const trashId = await trashIdOf(store, product.data.id)
    const detail = await store.owner<Detail>('GET', `/trash/${trashId}`)
    expect(detail.data.preview.kind).toBe('fields')
    expect(detail.data.preview.fields).toEqual([
      { label: 'Nama', value: 'Es Teh' },
      { label: 'Kode', value: 'ES-TEH' },
      { label: 'Harga jual', value: 'Rp6.000' }
    ])
    expect(JSON.stringify(detail.data.preview)).not.toContain(product.data.id)
  })

  it('menolak toko lain dan peran tanpa izin Tempat Sampah', async () => {
    const store = await createStore()
    const trashId = await trashedImage(store)

    const stranger = await createStore()
    expect((await stranger.owner('GET', `/trash/${trashId}`)).status).toBe(404)
    const foreignFile = await send('GET', `/trash/${trashId}/file`, undefined, stranger.cookie)
    expect(foreignFile.status).toBe(404)

    const cashier = await createCashier(store)
    expect((await cashier('GET', `/trash/${trashId}`)).status).toBe(403)
  })
})
