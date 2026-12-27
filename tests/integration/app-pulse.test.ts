import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createDbClient } from '@/server/db/client'
import { user } from '@/server/db/schema'
import { emitWorkspaceNotification } from '@/server/modules/notifications/notifications.service'
import type { AppPulseDto } from '@/shared/pulse-schemas'
import {
  createClient,
  createStore,
  prepareTestDatabase,
  send,
  testBindings
} from '../support/store-fixture'

beforeAll(prepareTestDatabase)

async function createReadOnlyMember(store: Awaited<ReturnType<typeof createStore>>) {
  const roleRes = await store.owner<{ id: string }>('POST', '/roles', {
    name: 'Analis Katalog',
    slug: 'analis-katalog',
    permissions: ['workspace:read', 'products:read']
  })
  expect(roleRes.status).toBe(201)
  const email = `analis-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const temporaryPassword = 'TempPass1234!'
  await store.owner('POST', '/members', {
    name: 'Analis Uji',
    email,
    temporaryPassword,
    roleId: roleRes.data.id
  })
  await createDbClient(testBindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
  const signInRes = await send('POST', '/auth/sign-in/email', {
    email,
    password: temporaryPassword
  })
  const cookie = signInRes.headers
    .getSetCookie()
    .map((raw) => raw.split(';')[0])
    .join('; ')
  await send(
    'POST',
    '/auth/first-password',
    { currentPassword: temporaryPassword, newPassword: 'FinalPassword9!' },
    cookie
  )
  return createClient(cookie)
}

describe('Denyut tunggal GET /api/v1/pulse', () => {
  it('menolak permintaan tanpa sesi aktif', async () => {
    const res = await send('GET', '/pulse')
    expect(res.status).toBe(401)
  })

  it('mengembalikan bagian sesuai izin pengguna dan mendeteksi perubahan notifikasi serta dapur', async () => {
    const store = await createStore('Kedai Pulse Tunggal')
    const otherStore = await createStore('Kedai Pulse Lain')
    const viewer = await createReadOnlyMember(store)

    const ownerBefore = await store.owner<AppPulseDto>('GET', '/pulse')
    expect(ownerBefore.status).toBe(200)
    expect(ownerBefore.data.auth.authenticated).toBe(true)
    expect(ownerBefore.data.auth.workspaceId).toBe(store.workspaceId)
    expect(ownerBefore.data.auth.permissionsFingerprint).toMatch(/^\d+:[0-9a-f]{8}$/)
    expect(ownerBefore.data.notifications).not.toBeNull()
    expect(ownerBefore.data.kitchen).not.toBeNull()

    const viewerPulse = await viewer<AppPulseDto>('GET', '/pulse')
    expect(viewerPulse.status).toBe(200)
    expect(viewerPulse.data.notifications).not.toBeNull()
    expect(viewerPulse.data.kitchen).toBeNull()

    const createdNotif = await emitWorkspaceNotification(
      {
        workspaceId: store.workspaceId,
        category: 'system',
        title: 'Uji denyut',
        body: 'Notifikasi baru.'
      },
      testBindings
    )

    const ownerAfterNotif = await store.owner<AppPulseDto>('GET', '/pulse')
    const otherAfter = await otherStore.owner<AppPulseDto>('GET', '/pulse')
    expect(ownerAfterNotif.data.notifications?.latestId).toBe(createdNotif.id)
    expect(ownerAfterNotif.data.notifications?.unreadCount).toBeGreaterThan(
      ownerBefore.data.notifications?.unreadCount ?? 0
    )
    expect(otherAfter.data.notifications?.latestId).not.toBe(createdNotif.id)

    const product = await store.owner<{ id: string }>('POST', '/catalog/products', {
      name: 'Kopi Susu Pulse',
      requiresKitchen: true,
      sellPriceIdr: 22000,
      stockQty: 20
    })
    const tx = await store.owner('POST', '/pos/transactions', {
      paymentMethod: 'qris',
      amountPaidIdr: 22000,
      items: [{ productId: product.data.id, qty: 1 }]
    })
    expect(tx.status).toBe(201)

    const ownerAfterKitchen = await store.owner<AppPulseDto>('GET', '/pulse')
    expect(ownerAfterKitchen.data.kitchen?.marker).not.toBe(ownerBefore.data.kitchen?.marker)
    expect(ownerAfterKitchen.data.notifications?.unreadCount).toBeGreaterThan(
      ownerAfterNotif.data.notifications?.unreadCount ?? 0
    )
  })

  it('mengembalikan 401 setelah sesi dicabut', async () => {
    const store = await createStore('Kedai Pulse Revoke')
    const signOutRes = await send('POST', '/auth/sign-out', {}, store.cookie)
    expect(signOutRes.status).toBe(200)

    const afterRevoke = await store.owner<AppPulseDto>('GET', '/pulse')
    expect(afterRevoke.status).toBe(401)
  })
})
