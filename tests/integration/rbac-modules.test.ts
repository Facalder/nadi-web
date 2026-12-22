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

async function setupVerifiedOwnerWorkspace(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings
) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Owner Uji',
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
    { name: 'Kedai Nadi', businessType: 'coffee_shop' },
    ownerCookie
  )
  const wsBody = (await wsRes.json()) as {
    data: { workspace: { id: string }; roles: Array<{ id: string; systemKey: string }> }
  }
  return { ownerCookie, workspaceId: wsBody.data.workspace.id, systemRoles: wsBody.data.roles }
}

describe('Mode B provisioning, mandatory password change & KV cache invalidation', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menjalankan Mode B provisioning, wajib ganti password awal, dan invalidasi cache KV', async () => {
    const app = createApiApp()
    const { ownerCookie, systemRoles } = await setupVerifiedOwnerWorkspace(app, bindings)
    const baristaRoleRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/roles',
      { name: 'Kepala Barista', permissions: ['workspace:read', 'pos:transact'] },
      ownerCookie
    )
    expect(baristaRoleRes.status).toBe(201)
    const baristaRole = ((await baristaRoleRes.json()) as { data: { id: string } }).data
    const staffRole = systemRoles.find((r) => r.systemKey === 'staff')!

    const empEmail = `sari-${crypto.randomUUID().slice(0, 8)}@nadi.test`
    const provRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/members',
      {
        name: 'Sari Barista',
        email: empEmail,
        temporaryPassword: 'TempPassword123!',
        roleId: baristaRole.id,
        employeeCode: 'BAR-01',
        extraPermissions: { grant: ['members:read'], revoke: [] }
      },
      ownerCookie
    )
    expect(provRes.status).toBe(201)
    const member = ((await provRes.json()) as { data: { id: string } }).data

    expect(
      (await jsonReq(app, bindings, 'DELETE', `/roles/${baristaRole.id}`, undefined, ownerCookie))
        .status
    ).toBe(409)

    const empSignIn = await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
      email: empEmail,
      password: 'TempPassword123!'
    })
    expect(empSignIn.status).toBe(200)
    const empCookie = extractCookies(empSignIn)

    const blocked = await jsonReq(app, bindings, 'GET', '/members', undefined, empCookie)
    expect(blocked.status).toBe(403)
    expect(((await blocked.json()) as { error: { code: string } }).error.code).toBe(
      'PASSWORD_CHANGE_REQUIRED'
    )

    const fpBody = { currentPassword: 'TempPassword123!', newPassword: 'BaristaBaru123!' }
    expect(
      (await jsonReq(app, bindings, 'POST', '/auth/first-password', fpBody, empCookie)).status
    ).toBe(200)
    const wsBody = { name: 'Toko Sari', businessType: 'coffee_shop' }
    expect((await jsonReq(app, bindings, 'POST', '/workspaces', wsBody, empCookie)).status).toBe(
      403
    )
    expect((await jsonReq(app, bindings, 'GET', '/members', undefined, empCookie)).status).toBe(200)

    const patchBody = { roleId: staffRole.id, extraPermissions: { grant: [], revoke: [] } }
    expect(
      (await jsonReq(app, bindings, 'PATCH', `/members/${member.id}`, patchBody, ownerCookie))
        .status
    ).toBe(200)
    expect((await jsonReq(app, bindings, 'GET', '/members', undefined, empCookie)).status).toBe(403)
    expect(
      (await jsonReq(app, bindings, 'DELETE', `/roles/${baristaRole.id}`, undefined, ownerCookie))
        .status
    ).toBe(200)

    const resetBody = { temporaryPassword: 'ResetTempPassword9!' }
    expect(
      (
        await jsonReq(
          app,
          bindings,
          'POST',
          `/members/${member.id}/reset-password`,
          resetBody,
          ownerCookie
        )
      ).status
    ).toBe(200)
    expect((await jsonReq(app, bindings, 'GET', '/auth/me', undefined, empCookie)).status).toBe(401)
    expect(
      (await jsonReq(app, bindings, 'DELETE', `/members/${member.id}`, undefined, ownerCookie))
        .status
    ).toBe(200)
  })
})

describe('Proteksi anti-lockout dan anti-privilege-escalation RBAC', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menjaga role sistem owner dan memblokir delegasi non-owner melakukan eskalasi', async () => {
    const app = createApiApp()
    const { ownerCookie, systemRoles } = await setupVerifiedOwnerWorkspace(app, bindings)
    const ownerRole = systemRoles.find((r) => r.systemKey === 'owner')!
    const managerRole = systemRoles.find((r) => r.systemKey === 'manager')!

    expect(
      (
        await jsonReq(
          app,
          bindings,
          'PATCH',
          `/roles/${ownerRole.id}`,
          { permissions: ['workspace:read'] },
          ownerCookie
        )
      ).status
    ).toBe(403)

    const mgrEmail = `mgr-${crypto.randomUUID().slice(0, 8)}@nadi.test`
    await jsonReq(
      app,
      bindings,
      'POST',
      '/members',
      {
        name: 'Manajer Toko',
        email: mgrEmail,
        temporaryPassword: 'MgrTempPassword1!',
        roleId: managerRole.id,
        extraPermissions: { grant: ['roles:manage'], revoke: [] }
      },
      ownerCookie
    )
    await createDbClient(bindings.DB)
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.email, mgrEmail))

    const mgrSignIn = await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
      email: mgrEmail,
      password: 'MgrTempPassword1!'
    })
    const mgrCookie = extractCookies(mgrSignIn)
    await jsonReq(
      app,
      bindings,
      'POST',
      '/auth/first-password',
      { currentPassword: 'MgrTempPassword1!', newPassword: 'MgrStrongPassword2!' },
      mgrCookie
    )

    const escalationRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/roles',
      { name: 'Super Role', permissions: ['workspace:read', 'ai:governance'] },
      mgrCookie
    )
    expect(escalationRes.status).toBe(403)
    expect(((await escalationRes.json()) as { error: { code: string } }).error.code).toBe(
      'PRIVILEGE_ESCALATION_DENIED'
    )
  })
})
