import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { verification, workspaces } from '@/server/db/schema'
import { clearTestEmailOutbox, getTestEmailOutbox } from '@/server/mail/resend'
import {
  createCashier,
  createStore,
  prepareTestDatabase,
  testBindings
} from '../support/store-fixture'

type Store = Awaited<ReturnType<typeof createStore>>
type Me = { workspaces: Array<{ workspaceId: string; name: string; slug: string }> }
type Deleted = Array<{ id: string; name: string; restoreUntil: string }>

const DAY_MS = 24 * 60 * 60 * 1000
const database = () => createDbClient(testBindings.DB)

async function requestCode(store: Store): Promise<string> {
  clearTestEmailOutbox()
  const res = await store.owner('POST', '/workspaces/current/deletion-code')
  expect(res.status).toBe(200)
  const mail = getTestEmailOutbox().find((item) => item.to === store.email)
  const code = /\b\d{6}\b/.exec(mail?.text ?? '')?.[0]
  expect(code).toBeDefined()
  return code as string
}

function remove(store: Store, code: string, workspaceName = 'Kedai Uji') {
  return store.owner('DELETE', '/workspaces/current', { workspaceName, code })
}

function wrongCodeFor(code: string): string {
  return code === '000000' ? '111111' : '000000'
}

describe('hapus toko dengan kode email dan pemulihan', () => {
  beforeAll(prepareTestDatabase)

  it('hanya pemilik utama yang bisa meminta kode', async () => {
    const store = await createStore()
    const role = await store.owner<{ id: string }>('POST', '/roles', {
      name: 'Kepala Toko',
      slug: 'kepala-toko',
      permissions: ['workspace:read', 'workspace:manage']
    })
    const manager = await createCashier({
      ...store,
      roles: [{ id: role.data.id, systemKey: 'cashier' }]
    })
    const res = await manager('POST', '/workspaces/current/deletion-code')
    expect(res.status).toBe(403)
  })

  it('menahan permintaan kode ulang selama 60 detik', async () => {
    const store = await createStore()
    await requestCode(store)
    const again = await store.owner('POST', '/workspaces/current/deletion-code')
    expect(again.status).toBe(429)
  })

  it('menolak hapus tanpa kode, nama keliru, atau kode salah', async () => {
    const store = await createStore()
    expect((await store.owner('DELETE', '/workspaces/current', {})).status).toBe(422)
    const code = await requestCode(store)

    const wrongName = await remove(store, code, 'Toko Lain')
    expect(wrongName.error?.code).toBe('WORKSPACE_NAME_MISMATCH')

    const wrongCode = await remove(store, wrongCodeFor(code))
    expect(wrongCode.error?.code).toBe('INVALID_DELETION_CODE')

    const me = await store.owner<Me>('GET', '/auth/me')
    expect(me.data.workspaces).toHaveLength(1)
  })

  it('mengunci kode setelah lima kali salah', async () => {
    const store = await createStore()
    const code = await requestCode(store)
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await remove(store, wrongCodeFor(code))
    }
    const res = await remove(store, code)
    expect(res.error?.code).toBe('DELETION_CODE_EXPIRED')
  })

  it('menolak kode kedaluwarsa dan kode milik toko lain', async () => {
    const store = await createStore()
    const code = await requestCode(store)
    await database()
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(verification.id, `workspace-delete:${store.workspaceId}`))
    expect((await remove(store, code)).error?.code).toBe('DELETION_CODE_EXPIRED')

    const other = await createStore()
    const otherCode = await requestCode(other)
    await other.owner('POST', '/workspaces', { name: 'Cabang Dua', businessType: 'bakery' })
    const res = await remove(other, otherCode, 'Cabang Dua')
    expect(res.error?.code).toBe('DELETION_CODE_EXPIRED')
  })

  it('menolak hapus selama masih ada shift terbuka', async () => {
    const store = await createStore()
    await store.owner('POST', '/pos/shifts/open', { openingCashIdr: 0 })
    const code = await requestCode(store)
    const res = await remove(store, code)
    expect(res.status).toBe(409)
    expect(res.error?.code).toBe('SHIFT_OPEN')
  })
})

describe('pemulihan toko yang dihapus', () => {
  beforeAll(prepareTestDatabase)

  it('menghapus, mengirim cara memulihkan, lalu memulihkan toko', async () => {
    const store = await createStore()
    const code = await requestCode(store)
    clearTestEmailOutbox()
    expect((await remove(store, code)).status).toBe(200)

    const mail = getTestEmailOutbox().find((item) => item.to === store.email)
    expect(mail?.text).toContain('30 hari')
    const rows = await database()
      .select({ id: verification.id })
      .from(verification)
      .where(eq(verification.id, `workspace-delete:${store.workspaceId}`))
    expect(rows).toHaveLength(0)

    const deleted = await store.owner<Deleted>('GET', '/workspaces/deleted')
    expect(deleted.data.map((item) => item.id)).toEqual([store.workspaceId])

    const stranger = await createStore()
    const foreign = await stranger.owner('POST', `/workspaces/${store.workspaceId}/restore`)
    expect(foreign.status).toBe(404)
    expect((await stranger.owner<Deleted>('GET', '/workspaces/deleted')).data).toHaveLength(0)

    const restored = await store.owner('POST', `/workspaces/${store.workspaceId}/restore`)
    expect(restored.status).toBe(200)
    const me = await store.owner<Me>('GET', '/auth/me')
    expect(me.data.workspaces.map((item) => item.workspaceId)).toContain(store.workspaceId)
    expect((await store.owner<Deleted>('GET', '/workspaces/deleted')).data).toHaveLength(0)
  })

  it('memberi alamat baru bila alamat lama sudah dipakai toko lain', async () => {
    const name = `Warung K${crypto.randomUUID().slice(0, 6)}`
    const store = await createStore(name)
    const code = await requestCode(store)
    expect((await remove(store, code, name)).status).toBe(200)
    await store.owner('POST', '/workspaces', { name, businessType: 'culinary' })

    const restored = await store.owner('POST', `/workspaces/${store.workspaceId}/restore`)
    expect(restored.status).toBe(200)
    const me = await store.owner<Me>('GET', '/auth/me')
    const slugs = me.data.workspaces.map((item) => item.slug)
    expect(new Set(slugs).size).toBe(2)
  })

  it('tidak memulihkan toko yang sudah lewat 30 hari', async () => {
    const store = await createStore()
    const code = await requestCode(store)
    await remove(store, code)
    await database()
      .update(workspaces)
      .set({ deletedAt: new Date(Date.now() - 31 * DAY_MS) })
      .where(eq(workspaces.id, store.workspaceId))

    expect((await store.owner<Deleted>('GET', '/workspaces/deleted')).data).toHaveLength(0)
    const res = await store.owner('POST', `/workspaces/${store.workspaceId}/restore`)
    expect(res.status).toBe(404)
  })
})
