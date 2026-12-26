import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { clearTestEmailOutbox, getTestEmailOutbox } from '@/server/mail/resend'
import { ensureSuperAdmin } from '@/server/auth/seed-super-admin'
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

function postJson(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings,
  path: string,
  body: Record<string, unknown>,
  cookie?: string,
  ip?: string
) {
  return app.request(
    `http://localhost:3000/api/v1${path}`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        ...(cookie ? { cookie } : {}),
        ...(ip ? { 'cf-connecting-ip': ip } : {})
      },
      body: JSON.stringify(body)
    },
    bindings
  )
}

async function setupAuthTestEnv(bindings: TestBindings) {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  resetServerEnvCache()
  await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
}

describe('Owner signup, verifikasi email & onboarding workspace di workerd', () => {
  const bindings = getTestBindings()

  beforeAll(async () => setupAuthTestEnv(bindings))
  beforeEach(() => clearTestEmailOutbox())

  it('menolak role escalation signup, mewajibkan verifikasi email, dan men-seed workspace', async () => {
    const app = createApiApp()
    const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`

    const signupRes = await postJson(app, bindings, '/auth/sign-up/email', {
      name: 'Pemilik Toko',
      email,
      password: 'PasswordKuat123!',
      role: 'super_admin'
    })
    expect(signupRes.status).toBe(200)
    const signupBody = (await signupRes.json()) as { token: string | null; user: { role: string } }
    expect(signupBody.token).toBeNull()
    expect(signupBody.user.role).toBe('user')

    const unverifiedSignIn = await postJson(app, bindings, '/auth/sign-in/email', {
      email,
      password: 'PasswordKuat123!'
    })
    expect(unverifiedSignIn.status).toBe(403)

    const mail = getTestEmailOutbox().find((item) => item.to === email)
    const otpCode = /\b\d{6}\b/.exec(mail?.text ?? '')?.[0]
    expect(otpCode).toBeDefined()
    const verifyRes = await postJson(app, bindings, '/auth/email-otp/verify-email', {
      email,
      otp: otpCode
    })
    expect(verifyRes.status).toBe(200)

    const signInRes = await postJson(app, bindings, '/auth/sign-in/email', {
      email,
      password: 'PasswordKuat123!'
    })
    expect(signInRes.status).toBe(200)
    const cookie = extractCookies(signInRes)
    expect(cookie).toContain('better-auth.session_token=')

    const wsRes = await postJson(
      app,
      bindings,
      '/workspaces',
      { name: 'Kopi Nadi Pusat', businessType: 'coffee_shop' },
      cookie
    )
    expect(wsRes.status).toBe(201)
    const wsBody = (await wsRes.json()) as {
      data: { workspace: { id: string }; roles: Array<{ systemKey: string }> }
    }
    expect(wsBody.data.roles).toHaveLength(4)

    const meRes = await app.request(
      'http://localhost:3000/api/v1/auth/me',
      { method: 'GET', headers: { cookie } },
      bindings
    )
    const me = (await meRes.json()) as {
      data: { activeWorkspace: { workspaceId: string; systemKey: string } }
    }
    expect(me.data.activeWorkspace.workspaceId).toBe(wsBody.data.workspace.id)
    expect(me.data.activeWorkspace.systemKey).toBe('owner')

    const ws2Res = await postJson(
      app,
      bindings,
      '/workspaces',
      { name: 'Kopi Nadi Cabang 2', businessType: 'coffee_shop' },
      cookie
    )
    expect(ws2Res.status).toBe(201)
    const ws2Id = ((await ws2Res.json()) as { data: { workspace: { id: string } } }).data.workspace
      .id

    const switchBackRes = await postJson(
      app,
      bindings,
      '/auth/active-workspace',
      { workspaceId: wsBody.data.workspace.id },
      cookie
    )
    expect(switchBackRes.status).toBe(200)

    const crossTenantSwitch = await postJson(
      app,
      bindings,
      '/auth/active-workspace',
      { workspaceId: crypto.randomUUID() },
      cookie
    )
    expect(crossTenantSwitch.status).toBe(403)
    expect(ws2Id).not.toBe(wsBody.data.workspace.id)

    clearTestEmailOutbox()
    const resetReq = await postJson(app, bindings, '/auth/request-password-reset', {
      email,
      redirectTo: 'http://localhost:3000/reset-password'
    })
    expect(resetReq.status).toBe(200)
    const resetMail = getTestEmailOutbox().find((item) => item.to === email)
    const resetUrl = /https?:\/\/[^\s"<]+/.exec(resetMail?.text ?? '')?.[0]
    expect(resetUrl).toBeDefined()
    const token = /\/reset-password\/([^?]+)/.exec(resetUrl!)?.[1]
    expect(token).toBeDefined()
    const resetDo = await postJson(app, bindings, '/auth/reset-password', {
      token,
      newPassword: 'PasswordBaruReset123!'
    })
    expect(resetDo.status).toBe(200)
  })
})

describe('Seeder super_admin, blokir plugin admin & proteksi banned/deleted user', () => {
  const bindings = getTestBindings()

  beforeAll(async () => setupAuthTestEnv(bindings))

  it('menjalankan seeder idempoten serta menolak sesi akun banned dan soft-deleted', async () => {
    const app = createApiApp()
    const db = createDbClient(bindings.DB)
    const adminEmail = `admin-${crypto.randomUUID().slice(0, 8)}@nadi.test`

    const first = await ensureSuperAdmin({
      db,
      email: adminEmail,
      name: 'Super Admin Nadi',
      password: 'AdminPasswordKuat123!'
    })
    const second = await ensureSuperAdmin({
      db,
      email: adminEmail,
      name: 'Super Admin Nadi',
      password: 'AdminPasswordKuat123!'
    })
    expect(first.created).toBe(true)
    expect(second.created).toBe(false)

    const signInRes = await postJson(app, bindings, '/auth/sign-in/email', {
      email: adminEmail,
      password: 'AdminPasswordKuat123!'
    })
    expect(signInRes.status).toBe(200)
    const cookie = extractCookies(signInRes)

    const meRes = await app.request(
      'http://localhost:3000/api/v1/auth/me',
      { method: 'GET', headers: { cookie } },
      bindings
    )
    expect(((await meRes.json()) as { data: { user: { role: string } } }).data.user.role).toBe(
      'super_admin'
    )

    const pluginAdminRes = await app.request(
      'http://localhost:3000/api/v1/auth/admin/list-users',
      { method: 'GET', headers: { cookie } },
      bindings
    )
    expect(pluginAdminRes.status).toBe(404)

    await db.update(user).set({ banned: true }).where(eq(user.id, first.userId))
    const bannedMeRes = await app.request(
      'http://localhost:3000/api/v1/auth/me',
      { method: 'GET', headers: { cookie } },
      bindings
    )
    expect(bannedMeRes.status).toBe(403)

    await db
      .update(user)
      .set({ banned: false, deletedAt: new Date() })
      .where(eq(user.id, first.userId))
    const deletedMeRes = await app.request(
      'http://localhost:3000/api/v1/auth/me',
      { method: 'GET', headers: { cookie } },
      bindings
    )
    expect(deletedMeRes.status).toBe(401)
  })
})

describe('Rate limiting mutasi auth di workerd', () => {
  const bindings = getTestBindings()

  beforeAll(async () => setupAuthTestEnv(bindings))

  it('mengembalikan 429 setelah batas AUTH_RATE_LIMIT_PER_MIN terlewati', async () => {
    const app = createApiApp()
    const limitedBindings: TestBindings = { ...bindings, AUTH_RATE_LIMIT_PER_MIN: '2' }
    const email = `ratelimit-${crypto.randomUUID().slice(0, 8)}@nadi.test`
    const ip = '198.51.100.77'

    for (let i = 0; i < 2; i += 1) {
      const res = await postJson(
        app,
        limitedBindings,
        '/auth/sign-in/email',
        { email, password: 'WrongPassword123!' },
        undefined,
        ip
      )
      expect(res.status).toBe(401)
    }

    const blocked = await postJson(
      app,
      limitedBindings,
      '/auth/sign-in/email',
      { email, password: 'WrongPassword123!' },
      undefined,
      ip
    )
    expect(blocked.status).toBe(429)
  })
})
