import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { user } from '@/server/db/schema'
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
  if (list.length > 0) return list.map((raw) => raw.split(';')[0]).join('; ')
  const single = res.headers.get('set-cookie')
  return single ? single.split(';')[0] : ''
}

function jsonReq(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings,
  method: 'GET' | 'POST' | 'PATCH',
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

describe('Slug peran untuk URL dashboard', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menolak slug cadangan dan mengizinkan pemilik mengubah slug peran kustom', async () => {
    const app = createApiApp()
    const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
    const password = 'OwnerPassword123!'
    await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
      name: 'Owner Slug',
      email,
      password
    })
    await createDbClient(bindings.DB)
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.email, email))
    const ownerCookie = extractCookies(
      await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', { email, password })
    )
    const wsRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/workspaces',
      { name: 'Toko Slug', businessType: 'coffee_shop' },
      ownerCookie
    )
    const roles = (
      (await wsRes.json()) as { data: { roles: Array<{ id: string; systemKey: string }> } }
    ).data.roles
    const staffRole = roles.find((item) => item.systemKey === 'staff')!

    const reservedRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/roles',
      { name: 'Admin Toko', slug: 'admin', permissions: ['workspace:read'] },
      ownerCookie
    )
    expect(reservedRes.status).toBe(409)
    expect(((await reservedRes.json()) as { error: { code: string } }).error.code).toBe(
      'ROLE_SLUG_RESERVED'
    )

    const systemRenameRes = await jsonReq(
      app,
      bindings,
      'PATCH',
      `/roles/${staffRole.id}`,
      { slug: 'pegawai' },
      ownerCookie
    )
    expect(systemRenameRes.status).toBe(403)
    expect(((await systemRenameRes.json()) as { error: { code: string } }).error.code).toBe(
      'SYSTEM_ROLE_IMMUTABLE'
    )

    const customRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/roles',
      { name: 'Kepala Gudang', slug: 'kepala-gudang', permissions: ['workspace:read'] },
      ownerCookie
    )
    expect(customRes.status).toBe(201)
    const customRole = ((await customRes.json()) as { data: { id: string; slug: string } }).data
    expect(customRole.slug).toBe('kepala-gudang')

    const renameRes = await jsonReq(
      app,
      bindings,
      'PATCH',
      `/roles/${customRole.id}`,
      { slug: 'koordinator-stok' },
      ownerCookie
    )
    expect(renameRes.status).toBe(200)
    expect(((await renameRes.json()) as { data: { slug: string } }).data.slug).toBe(
      'koordinator-stok'
    )

    const reservedRenameRes = await jsonReq(
      app,
      bindings,
      'PATCH',
      `/roles/${customRole.id}`,
      { slug: 'owner' },
      ownerCookie
    )
    expect(reservedRenameRes.status).toBe(409)
    expect(((await reservedRenameRes.json()) as { error: { code: string } }).error.code).toBe(
      'ROLE_SLUG_RESERVED'
    )
  })
})
