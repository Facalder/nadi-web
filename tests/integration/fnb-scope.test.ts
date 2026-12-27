import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, prepareTestDatabase } from '../support/store-fixture'

type Profile = { businessType: string; businessTypeLabel: string | null }
type Me = { workspaces: Profile[] }

describe('Jenis usaha F&B di server', () => {
  let store: Awaited<ReturnType<typeof createStore>>

  beforeAll(async () => {
    await prepareTestDatabase()
    store = await createStore('Kedai Jenis Usaha')
  })

  it('menolak jenis usaha di luar makanan dan minuman', async () => {
    for (const businessType of ['retail', 'fashion']) {
      const created = await store.owner('POST', '/workspaces', {
        name: 'Toko Ditolak',
        businessType
      })
      expect(created.status).toBe(422)
      const updated = await store.owner('PATCH', '/workspaces/current', { businessType })
      expect(updated.status).toBe(422)
    }
  })

  it('wajib meminta nama jenis usaha untuk "F&B lainnya" lalu menampilkannya', async () => {
    const missing = await store.owner('POST', '/workspaces', {
      name: 'Toko Tanpa Nama Jenis',
      businessType: 'other_fnb'
    })
    expect(missing.status).toBe(422)

    const updatedWithout = await store.owner('PATCH', '/workspaces/current', {
      businessType: 'other_fnb'
    })
    expect(updatedWithout.status).toBe(422)

    const saved = await store.owner<Profile>('PATCH', '/workspaces/current', {
      businessType: 'other_fnb',
      businessTypeLabel: 'Kedai Jamu'
    })
    expect(saved.status).toBe(200)
    expect(saved.data.businessTypeLabel).toBe('Kedai Jamu')

    const me = await store.owner<Me>('GET', '/auth/me')
    expect(me.data.workspaces[0].businessTypeLabel).toBe('Kedai Jamu')
  })

  it('menghapus nama buatan sendiri saat jenis usaha diganti', async () => {
    const saved = await store.owner<Profile>('PATCH', '/workspaces/current', {
      businessType: 'bakery'
    })
    expect(saved.data).toMatchObject({ businessType: 'bakery', businessTypeLabel: null })
  })

  it('menerima "F&B lainnya" saat membuat toko baru', async () => {
    const created = await store.owner<{ workspace: Profile }>('POST', '/workspaces', {
      name: 'Angkringan Baru',
      businessType: 'other_fnb',
      businessTypeLabel: 'Angkringan'
    })
    expect(created.status).toBe(201)
    expect(created.data.workspace.businessTypeLabel).toBe('Angkringan')
  })
})
