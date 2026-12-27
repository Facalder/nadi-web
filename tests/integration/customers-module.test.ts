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
    name: 'Pemilik Pelanggan',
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
    { name: 'Toko Pelanggan', businessType: 'culinary' },
    ownerCookie
  )
  const wsBody = (await wsRes.json()) as {
    data: { roles: Array<{ id: string; systemKey: string }> }
  }
  return { ownerCookie, systemRoles: wsBody.data.roles }
}

describe('Modul customers (CRUD, maskCode, isolasi PII AI)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('membuat pelanggan dengan maskCode otomatis dan memblokir PII di endpoint /masked', async () => {
    const app = createApiApp()
    const { ownerCookie, systemRoles } = await setupOwnerWorkspace(app, bindings)

    const createRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/customers',
      {
        fullName: 'Ibu Ratna Sari',
        phone: '081234567890',
        email: 'ratna@contoh.id',
        address: 'Jl. Merdeka No. 12'
      },
      ownerCookie
    )
    expect(createRes.status).toBe(201)
    const created = (
      (await createRes.json()) as { data: { id: string; maskCode: string; fullName: string } }
    ).data
    expect(created.maskCode.startsWith('PLG-')).toBe(true)

    const dupPhone = await jsonReq(
      app,
      bindings,
      'POST',
      '/customers',
      { fullName: 'Duplikat HP', phone: '081234567890' },
      ownerCookie
    )
    expect(dupPhone.status).toBe(409)

    const maskedRes = await jsonReq(
      app,
      bindings,
      'GET',
      '/customers/masked',
      undefined,
      ownerCookie
    )
    expect(maskedRes.status).toBe(200)
    const maskedPayload = (await maskedRes.json()) as {
      data: { items: Array<Record<string, unknown>> }
    }
    const item = maskedPayload.data.items[0]
    expect(item.maskCode).toBe(created.maskCode)
    expect(item.fullName).toBeUndefined()
    expect(item.phone).toBeUndefined()
    expect(item.email).toBeUndefined()
    expect(item.address).toBeUndefined()

    const cashierRole = systemRoles.find((r) => r.systemKey === 'cashier')!
    const cashierEmail = `kasir-${crypto.randomUUID().slice(0, 8)}@nadi.test`
    await jsonReq(
      app,
      bindings,
      'POST',
      '/members',
      {
        name: 'Kasir',
        email: cashierEmail,
        temporaryPassword: 'KasirTempPassword1!',
        roleId: cashierRole.id
      },
      ownerCookie
    )
    const cashierCookie = extractCookies(
      await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
        email: cashierEmail,
        password: 'KasirTempPassword1!'
      })
    )
    await jsonReq(
      app,
      bindings,
      'POST',
      '/auth/first-password',
      { currentPassword: 'KasirTempPassword1!', newPassword: 'KasirStrongPassword1!' },
      cashierCookie
    )
    expect(
      (await jsonReq(app, bindings, 'GET', '/customers/masked', undefined, cashierCookie)).status
    ).toBe(403)

    expect(
      (await jsonReq(app, bindings, 'DELETE', `/customers/${created.id}`, undefined, ownerCookie))
        .status
    ).toBe(200)
  })
})
