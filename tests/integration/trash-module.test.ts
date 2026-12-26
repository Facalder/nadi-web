import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { dataImports, trash, user } from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'

type TestBindings = {
  DB: D1Database
  CACHE_KV: KVNamespace
  R2_BUCKET: R2Bucket
  TEST_MIGRATIONS: D1Migration[]
  [key: string]: unknown
}

function getTestBindings(): TestBindings {
  return {
    ...(cfEnv as unknown as TestBindings),
    NODE_ENV: 'test',
    APP_NAME: 'nadi-web',
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    CACHE_DRIVER: 'cloudflare-kv',
    BETTER_AUTH_SECRET: 'test-better-auth-secret-minimum-32-chars',
    BETTER_AUTH_URL: 'http://localhost:3000',
    RESEND_API_KEY: '',
    AUTH_RATE_LIMIT_PER_MIN: '50'
  }
}

function extractCookies(res: Response): string {
  const list = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  if (list.length > 0) {
    return list.map((raw) => raw.split(';')[0]).join('; ')
  }
  const single = res.headers.get('set-cookie')
  return single ? single.split(';')[0] : ''
}

function jsonReq(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  body?: Record<string, unknown>,
  cookie?: string
) {
  return app.request(
    `http://localhost:3000/api/v1${path}`,
    {
      method,
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        ...(cookie ? { cookie } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    },
    bindings
  )
}

async function setupOwnerWorkspace(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Trash',
    email,
    password
  })
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
  const signInRes = await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', { email, password })
  const ownerCookie = extractCookies(signInRes)
  const wsRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/workspaces',
    { name: 'Toko Trash', businessType: 'culinary' },
    ownerCookie
  )
  const wsBody = (await wsRes.json()) as {
    data: { workspace: { id: string }; roles: Array<{ id: string; systemKey: string }> }
  }
  return { ownerCookie, workspaceId: wsBody.data.workspace.id, systemRoles: wsBody.data.roles }
}

async function createCashierCookie(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings,
  ownerCookie: string,
  roleId: string
): Promise<string> {
  const email = `kasir-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  await jsonReq(
    app,
    bindings,
    'POST',
    '/members',
    { name: 'Kasir', email, temporaryPassword: 'KasirTempPassword1!', roleId },
    ownerCookie
  )
  const cookie = extractCookies(
    await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
      email,
      password: 'KasirTempPassword1!'
    })
  )
  await jsonReq(
    app,
    bindings,
    'POST',
    '/auth/first-password',
    { currentPassword: 'KasirTempPassword1!', newPassword: 'KasirPasswordStrong1!' },
    cookie
  )
  return cookie
}

describe('Modul trash (restore guard)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('memulihkan role dari trash dan menolak restore jika slug bentrok', async () => {
    const app = createApiApp()
    const { ownerCookie, systemRoles } = await setupOwnerWorkspace(app, bindings)
    const cashierRole = systemRoles.find((r) => r.systemKey === 'cashier')!
    const cashierCookie = await createCashierCookie(app, bindings, ownerCookie, cashierRole.id)
    expect((await jsonReq(app, bindings, 'GET', '/trash', undefined, cashierCookie)).status).toBe(
      403
    )

    const roleRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/roles',
      { name: 'Admin Gudang', slug: 'admin-gudang', permissions: ['workspace:read'] },
      ownerCookie
    )
    const roleId = ((await roleRes.json()) as { data: { id: string } }).data.id
    await jsonReq(app, bindings, 'DELETE', `/roles/${roleId}`, undefined, ownerCookie)

    const trashList = (
      (await (await jsonReq(app, bindings, 'GET', '/trash', undefined, ownerCookie)).json()) as {
        data: { items: Array<{ id: string; entityId: string }> }
      }
    ).data.items
    const roleTrashId = trashList.find((item) => item.entityId === roleId)!.id
    expect(
      (
        await jsonReq(
          app,
          bindings,
          'POST',
          `/trash/${roleTrashId}/restore`,
          undefined,
          ownerCookie
        )
      ).status
    ).toBe(200)

    await jsonReq(app, bindings, 'DELETE', `/roles/${roleId}`, undefined, ownerCookie)
    await jsonReq(
      app,
      bindings,
      'POST',
      '/roles',
      { name: 'Admin Gudang Baru', slug: 'admin-gudang', permissions: ['workspace:read'] },
      ownerCookie
    )
    const trashList2 = (
      (await (await jsonReq(app, bindings, 'GET', '/trash', undefined, ownerCookie)).json()) as {
        data: { items: Array<{ id: string; entityId: string }> }
      }
    ).data.items
    const roleTrashId2 = trashList2.find((item) => item.entityId === roleId)!.id
    expect(
      (
        await jsonReq(
          app,
          bindings,
          'POST',
          `/trash/${roleTrashId2}/restore`,
          undefined,
          ownerCookie
        )
      ).status
    ).toBe(409)
  })
})

describe('Modul trash (purge expired & R2)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menghapus permanen data_import kedaluwarsa beserta objek R2', async () => {
    const app = createApiApp()
    const { ownerCookie, workspaceId } = await setupOwnerWorkspace(app, bindings)
    const db = createDbClient(bindings.DB)
    const importId = crypto.randomUUID()
    const importTrashId = crypto.randomUUID()
    const r2Key = `imports/${workspaceId}/${crypto.randomUUID()}.csv`
    const pastDate = new Date(Date.now() - 86400000)
    await bindings.R2_BUCKET.put(r2Key, 'sku,name\nKOP-1,Kopi Susu')
    await db.batch([
      db.insert(dataImports).values({
        id: importId,
        workspaceId,
        importType: 'products',
        originalFilename: 'produk.csv',
        r2ObjectKey: r2Key,
        fileSha256: 'abc123',
        mimeType: 'text/csv',
        fileSizeBytes: 25,
        status: 'uploaded',
        createdAt: pastDate,
        updatedAt: pastDate,
        deletedAt: pastDate
      }),
      db.insert(trash).values({
        id: importTrashId,
        workspaceId,
        entityType: 'data_import',
        entityId: importId,
        displayName: 'produk.csv',
        snapshotJson: JSON.stringify({ r2ObjectKey: r2Key }),
        deletedAt: pastDate,
        purgeAfter: pastDate
      })
    ])

    const purgeExpiredRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/trash/purge-expired',
      undefined,
      ownerCookie
    )
    expect(purgeExpiredRes.status).toBe(200)
    const purgeBody = (await purgeExpiredRes.json()) as { data: { purgedCount: number } }
    expect(purgeBody.data.purgedCount).toBe(1)
    expect(await bindings.R2_BUCKET.get(r2Key)).toBeNull()
  })
})
