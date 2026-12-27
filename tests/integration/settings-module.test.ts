import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { auditLogs, user } from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import {
  dispatchNotification,
  emitWorkspaceNotification
} from '@/server/modules/notifications/notifications.service'

type TestBindings = {
  DB: D1Database
  CACHE_KV: KVNamespace
  R2_BUCKET: R2Bucket
  TEST_MIGRATIONS: D1Migration[]
  [key: string]: unknown
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
type Payload<T> = { data: T }
type NotificationList = {
  items: Array<{ id: string; category: string; title: string; readAt: string | null }>
  unreadCount: number
}

const ORIGIN = 'http://localhost:3000'
const PASSWORD = 'OwnerPassword123!'
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0])

const bindings: TestBindings = {
  ...(cfEnv as unknown as TestBindings),
  NODE_ENV: 'test',
  APP_NAME: 'nadi-web',
  NEXT_PUBLIC_APP_URL: ORIGIN,
  CACHE_DRIVER: 'cloudflare-kv',
  BETTER_AUTH_SECRET: 'test-better-auth-secret-minimum-32-chars',
  BETTER_AUTH_URL: ORIGIN,
  RESEND_API_KEY: '',
  AUTH_RATE_LIMIT_PER_MIN: '200'
}
const app = createApiApp()

function send(method: Method, path: string, cookie = '', body?: Record<string, unknown>) {
  return app.request(
    `${ORIGIN}/api/v1${path}`,
    {
      method,
      headers: {
        'content-type': 'application/json',
        origin: ORIGIN,
        'sec-fetch-site': 'same-origin',
        ...(cookie ? { cookie } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    },
    bindings
  )
}

async function readData<T>(res: Response): Promise<T> {
  return ((await res.json()) as Payload<T>).data
}

async function signIn(email: string, password: string): Promise<string> {
  const res = await send('POST', '/auth/sign-in/email', '', { email, password })
  return res.headers
    .getSetCookie()
    .map((raw) => raw.split(';')[0])
    .join('; ')
}

async function createOwner(name: string) {
  const email = `set-owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  await send('POST', '/auth/sign-up/email', '', { name, email, password: PASSWORD })
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
  const cookie = await signIn(email, PASSWORD)
  const created = await readData<{
    workspace: { id: string; logoUrl: string | null }
    roles: Array<{ id: string; systemKey: string }>
  }>(await send('POST', '/workspaces', cookie, { name: `Toko ${name}`, businessType: 'culinary' }))
  return { cookie, workspaceId: created.workspace.id, roles: created.roles }
}

async function createMember(owner: Awaited<ReturnType<typeof createOwner>>, systemKey: string) {
  const email = `set-emp-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const temporaryPassword = 'Sementara123!'
  const created = await send('POST', '/members', owner.cookie, {
    name: 'Karyawan Uji',
    email,
    temporaryPassword,
    roleId: owner.roles.find((role) => role.systemKey === systemKey)!.id
  })
  expect(created.status).toBe(201)
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true, mustChangePassword: false })
    .where(eq(user.email, email))
  return signIn(email, temporaryPassword)
}

async function uploadMedia(cookie: string, category: string): Promise<{ id: string; url: string }> {
  const form = new FormData()
  form.append('file', new File([PNG], 'logo.png', { type: 'image/png' }))
  form.append('category', category)
  const res = await app.request(
    `${ORIGIN}/api/v1/media/upload`,
    {
      method: 'POST',
      headers: { origin: ORIGIN, 'sec-fetch-site': 'same-origin', cookie },
      body: form
    },
    bindings
  )
  expect(res.status).toBe(201)
  return readData(res)
}

async function listNotifications(cookie: string): Promise<NotificationList> {
  return readData(await send('GET', '/notifications', cookie))
}

beforeAll(async () => {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = ORIGIN
  resetServerEnvCache()
  await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
})

describe('workspace profile settings', () => {
  it('persists contact and receipt fields, audits the diff, and rejects cashiers', async () => {
    const owner = await createOwner('Profil')
    const saved = await send('PATCH', '/workspaces/current', owner.cookie, {
      address: '  Jl. Melati 1  ',
      phone: '0812-3456-789',
      receiptFooter: 'Terima kasih'
    })
    expect(saved.status).toBe(200)
    expect(await readData(await send('GET', '/workspaces/current', owner.cookie))).toMatchObject({
      name: 'Toko Profil',
      address: 'Jl. Melati 1',
      phone: '0812-3456-789',
      receiptFooter: 'Terima kasih'
    })

    const logs = await createDbClient(bindings.DB)
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.workspaceId, owner.workspaceId))
    const diff = logs.find((log) => log.action === 'workspace_updated')?.humanDiffJson
    expect(JSON.parse(diff!)).toMatchObject({
      before: { address: null },
      after: { address: 'Jl. Melati 1' }
    })

    const cleared = await send('PATCH', '/workspaces/current', owner.cookie, { address: '' })
    expect(await readData(cleared)).toMatchObject({ address: null })
    const badPhone = await send('PATCH', '/workspaces/current', owner.cookie, { phone: 'telepon' })
    expect(badPhone.status).toBe(422)

    const cashier = await createMember(owner, 'cashier')
    expect((await send('GET', '/workspaces/current', cashier)).status).toBe(200)
    expect(
      (await send('PATCH', '/workspaces/current', cashier, { address: 'Diubah kasir' })).status
    ).toBe(403)
  })

  it('accepts only a logo asset owned by the active workspace', async () => {
    const owner = await createOwner('Logo')
    const other = await createOwner('Lain')
    const setLogo = (logoAssetId: string | null) =>
      send('PATCH', '/workspaces/current', owner.cookie, { logoAssetId })

    const logo = await uploadMedia(owner.cookie, 'workspace_logo')
    expect(await readData(await setLogo(logo.id))).toMatchObject({ logoUrl: logo.url })

    const product = await uploadMedia(owner.cookie, 'product')
    expect((await setLogo(product.id)).status).toBe(400)
    const foreign = await uploadMedia(other.cookie, 'workspace_logo')
    expect((await setLogo(foreign.id)).status).toBe(404)
    expect(await readData(await setLogo(null))).toMatchObject({ logoUrl: null })
  })
})

describe('notification settings', () => {
  it('keeps read state, scope, and muted categories separate per user', async () => {
    const owner = await createOwner('Notif')
    const staff = await createMember(owner, 'staff')
    const base = { workspaceId: owner.workspaceId, body: 'Isi' }
    const kitchen = await emitWorkspaceNotification(
      { ...base, category: 'pos_kitchen', permissionScope: 'pos:kitchen', title: 'Dapur' },
      bindings
    )
    const approval = await emitWorkspaceNotification(
      { ...base, category: 'ai_approval', permissionScope: 'ai:read', title: 'Izin' },
      bindings
    )

    expect((await listNotifications(owner.cookie)).unreadCount).toBe(2)
    expect((await listNotifications(staff)).items.map((item) => item.id)).toEqual([kitchen.id])
    expect((await send('PATCH', `/notifications/${approval.id}/read`, staff)).status).toBe(404)

    expect((await send('POST', '/notifications/read-all', staff)).status).toBe(200)
    expect((await listNotifications(staff)).unreadCount).toBe(0)
    expect((await listNotifications(owner.cookie)).unreadCount).toBe(2)

    const muted = await send('PUT', '/notifications/preferences', owner.cookie, {
      mutedCategories: ['pos_kitchen']
    })
    expect(muted.status).toBe(200)
    const ownerList = await listNotifications(owner.cookie)
    expect(ownerList.items.map((item) => item.id)).toEqual([approval.id])
    expect(ownerList.unreadCount).toBe(1)
    expect(await readData(await send('GET', '/notifications/preferences', staff))).toEqual({
      mutedCategories: []
    })

    await send('POST', '/notifications/read-all', owner.cookie)
    await send('PUT', '/notifications/preferences', owner.cookie, { mutedCategories: [] })
    expect((await listNotifications(owner.cookie)).unreadCount).toBe(1)
    const invalid = await send('PUT', '/notifications/preferences', owner.cookie, {
      mutedCategories: ['tidak_ada']
    })
    expect(invalid.status).toBe(422)
  })

  it('deduplicates low-stock alerts and filters by search, category, and sourceModule', async () => {
    const owner = await createOwner('NotifTrace')
    const first = await dispatchNotification(
      {
        eventKey: 'stock.low_threshold_reached',
        workspaceId: owner.workspaceId,
        txId: 'tx-1',
        receiptNo: 'INV-101'
      },
      bindings
    )
    const duplicate = await dispatchNotification(
      {
        eventKey: 'stock.low_threshold_reached',
        workspaceId: owner.workspaceId,
        txId: 'tx-2',
        receiptNo: 'INV-102'
      },
      bindings
    )
    expect(first?.eventKey).toBe('stock.low_threshold_reached')
    expect(duplicate).toBeNull()

    await dispatchNotification(
      {
        eventKey: 'import.completed',
        workspaceId: owner.workspaceId,
        importId: 'imp-1',
        filename: 'menu-toko.csv',
        status: 'validated',
        totalRows: 12,
        failedRows: 0
      },
      bindings
    )

    const filtered = await readData<NotificationList>(
      await send('GET', '/notifications?sourceModule=imports&q=menu-toko', owner.cookie)
    )
    expect(filtered.items).toHaveLength(1)
    expect(filtered.items[0]?.title).toBe('Impor data selesai')
  })
})

describe('account profile settings', () => {
  it('validates the display name before forwarding to better auth', async () => {
    const owner = await createOwner('Akun')
    const update = (body: Record<string, unknown>) =>
      send('POST', '/auth/update-user', owner.cookie, body)

    expect((await update({ name: 'A' })).status).toBe(422)
    expect((await update({ name: 'x'.repeat(101) })).status).toBe(422)
    expect((await update({ name: 'Nama Sah', image: 'https://contoh.test/a.png' })).status).toBe(
      422
    )
    expect((await send('POST', '/auth/update-user', '', { name: 'Tanpa Sesi' })).status).toBe(401)
    expect((await update({ name: '   Pemilik Baru   ' })).status).toBe(200)
    expect(await readData(await send('GET', '/auth/me', owner.cookie))).toMatchObject({
      user: { name: 'Pemilik Baru' }
    })
  })
})
