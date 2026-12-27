import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { insertNotificationRow } from '@/server/modules/notifications/notifications.repository'
import { emitWorkspaceNotification } from '@/server/modules/notifications/notifications.service'
import { loadActor } from '../support/chat-fixture'
import { createStore, prepareTestDatabase, testBindings } from '../support/store-fixture'

type Pulse = { unreadCount: number; latestId: string | null }
type Feed = { items: Array<{ id: string; requiresAction: boolean }>; unreadCount: number }

beforeAll(prepareTestDatabase)

async function setup(name: string) {
  const store = await createStore(name)
  const actor = await loadActor(store)
  return { store, workspaceId: actor.activeWorkspaceId! }
}

const emit = (workspaceId: string) =>
  emitWorkspaceNotification(
    { workspaceId, category: 'system', title: 'Kabar toko', body: 'Isi kabar.' },
    testBindings
  )

describe('Penanda notifikasi', () => {
  it('berubah saat ada notifikasi baru dan tidak bocor ke toko lain', async () => {
    const first = await setup('Kedai Pulse')
    const other = await setup('Kedai Lain')
    const before = await first.store.owner<Pulse>('GET', '/notifications/pulse')

    const created = await emit(first.workspaceId)
    const after = await first.store.owner<Pulse>('GET', '/notifications/pulse')
    const outside = await other.store.owner<Pulse>('GET', '/notifications/pulse')

    expect(after.status).toBe(200)
    expect(after.data.latestId).toBe(created.id)
    expect(after.data.unreadCount).toBe(before.data.unreadCount + 1)
    expect(outside.data.latestId).not.toBe(created.id)
  })

  it('hanya menghitung yang belum dibaca dalam 30 hari terakhir', async () => {
    const { store, workspaceId } = await setup('Kedai Lama')
    const before = await store.owner<Pulse>('GET', '/notifications/pulse')
    await insertNotificationRow(createDbClient(testBindings.DB!), {
      id: crypto.randomUUID(),
      workspaceId,
      recipientUserId: null,
      permissionScope: null,
      category: 'system',
      severity: 'info',
      eventKey: 'legacy',
      sourceModule: 'system',
      dedupKey: null,
      requestId: null,
      emailStatus: 'none',
      title: 'Kabar lama',
      body: 'Sudah lewat.',
      actionUrl: null,
      entityType: null,
      entityId: null,
      now: new Date(Date.now() - 31 * 86_400_000)
    })

    const pulse = await store.owner<Pulse>('GET', '/notifications/pulse')
    const unread = await store.owner<Feed>('GET', '/notifications?unreadOnly=true')

    expect(pulse.data.unreadCount).toBe(before.data.unreadCount)
    expect(unread.data.items).toHaveLength(before.data.unreadCount)
  })

  it('menandai semua dibaca dua kali tanpa gagal', async () => {
    const { store, workspaceId } = await setup('Kedai Baca')
    await emit(workspaceId)

    await store.owner('POST', '/notifications/read-all')
    const second = await store.owner('POST', '/notifications/read-all')
    const feed = await store.owner<Feed>('GET', '/notifications')

    expect(second.status).toBe(200)
    expect(feed.data.unreadCount).toBe(0)
    expect(feed.data.items.every((item) => item.requiresAction === false)).toBe(true)
  })
})
