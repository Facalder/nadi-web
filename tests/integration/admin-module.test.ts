import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { auditLogs, user } from '@/server/db/schema'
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

async function setupAdminAndTenant(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const db = createDbClient(bindings.DB)
  const adminEmail = `admin-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const ownerEmail = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'StrongPassword123!'

  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Super Admin',
    email: adminEmail,
    password
  })
  await db
    .update(user)
    .set({ emailVerified: true, role: 'super_admin' })
    .where(eq(user.email, adminEmail))
  const adminCookie = extractCookies(
    await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', { email: adminEmail, password })
  )

  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Toko',
    email: ownerEmail,
    password
  })
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, ownerEmail))
  const ownerCookie = extractCookies(
    await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', { email: ownerEmail, password })
  )
  const wsRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/workspaces',
    { name: 'Toko Sentosa', businessType: 'culinary' },
    ownerCookie
  )
  const workspaceId = ((await wsRes.json()) as { data: { workspace: { id: string } } }).data
    .workspace.id

  await jsonReq(
    app,
    bindings,
    'POST',
    '/customers',
    {
      fullName: 'Budi Rahasia',
      phone: '081234567899',
      email: 'budi.rahasia@gmail.com',
      address: 'Jl. Rahasia No 99'
    },
    ownerCookie
  )

  return { adminCookie, ownerCookie, workspaceId, adminPassword: password }
}

async function verifyAdminControlsAndPiiIsolation(bindings: TestBindings) {
  const app = createApiApp()
  const { adminCookie, ownerCookie, workspaceId, adminPassword } = await setupAdminAndTenant(
    app,
    bindings
  )

  const forbiddenRes = await jsonReq(app, bindings, 'GET', '/admin/summary', undefined, ownerCookie)
  expect(forbiddenRes.status).toBe(403)

  const summaryRes = await jsonReq(app, bindings, 'GET', '/admin/summary', undefined, adminCookie)
  expect(summaryRes.status).toBe(200)
  const summaryText = await summaryRes.text()
  expect(summaryText).not.toContain('Budi Rahasia')
  expect(summaryText).not.toContain('081234567899')
  expect(summaryText).not.toContain('budi.rahasia@gmail.com')

  const listRes = await jsonReq(app, bindings, 'GET', '/admin/workspaces', undefined, adminCookie)
  expect(listRes.status).toBe(200)
  const listText = await listRes.text()
  expect(listText).toContain(workspaceId)
  expect(listText).not.toContain('Budi Rahasia')

  const detailRes = await jsonReq(
    app,
    bindings,
    'GET',
    `/admin/workspaces/${workspaceId}`,
    undefined,
    adminCookie
  )
  expect(detailRes.status).toBe(200)
  const detailText = await detailRes.text()
  expect(detailText).toContain('Toko Sentosa')
  expect(detailText).not.toContain('081234567899')
  expect(detailText).not.toContain('Jl. Rahasia')

  const suspendWithoutPasswordRes = await jsonReq(
    app,
    bindings,
    'POST',
    `/admin/workspaces/${workspaceId}/status`,
    { status: 'suspended', suspendedReason: 'Indikasi penyalahgunaan' },
    adminCookie
  )
  expect(suspendWithoutPasswordRes.status).toBe(400)

  const suspendRes = await jsonReq(
    app,
    bindings,
    'POST',
    `/admin/workspaces/${workspaceId}/status`,
    {
      status: 'suspended',
      suspendedReason: 'Indikasi penyalahgunaan',
      currentPassword: adminPassword
    },
    adminCookie
  )
  expect(suspendRes.status).toBe(200)

  const tenantBlocked = await jsonReq(
    app,
    bindings,
    'GET',
    '/catalog/products',
    undefined,
    ownerCookie
  )
  expect(tenantBlocked.status).toBe(403)
  expect(((await tenantBlocked.json()) as { error: { code: string } }).error.code).toBe(
    'WORKSPACE_SUSPENDED'
  )

  const logs = await createDbClient(bindings.DB)
    .select({ category: auditLogs.eventCategory, action: auditLogs.action })
    .from(auditLogs)
    .where(eq(auditLogs.workspaceId, workspaceId))
  expect(
    logs.some((l) => l.category === 'platform' && l.action === 'platform.workspace_suspended')
  ).toBe(true)

  const reactivateRes = await jsonReq(
    app,
    bindings,
    'POST',
    `/admin/workspaces/${workspaceId}/status`,
    { status: 'active' },
    adminCookie
  )
  expect(reactivateRes.status).toBe(200)

  const tenantRestored = await jsonReq(
    app,
    bindings,
    'GET',
    '/catalog/products',
    undefined,
    ownerCookie
  )
  expect(tenantRestored.status).toBe(200)
}

describe('Modul Admin Platform', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('mengamankan endpoint super_admin, bebas PII pelanggan, serta mendukung suspend & reaktivasi workspace', async () => {
    await verifyAdminControlsAndPiiIsolation(bindings)
  })
})
