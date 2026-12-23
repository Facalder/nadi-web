import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { clearTestEmailOutbox, getTestEmailOutbox } from '@/server/mail/resend'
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
  cookie?: string
) {
  return app.request(
    `http://localhost:3000/api/v1${path}`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        ...(cookie ? { cookie } : {})
      },
      body: JSON.stringify(body)
    },
    bindings
  )
}

async function prepareOtpTestEnv(bindings: TestBindings) {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  resetServerEnvCache()
  await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
}

describe('Email OTP 6 digit di workerd', () => {
  const bindings = getTestBindings()

  beforeAll(async () => prepareOtpTestEnv(bindings))
  beforeEach(() => clearTestEmailOutbox())

  it('memverifikasi email dan login owner menggunakan OTP 6 digit', async () => {
    const app = createApiApp()
    const email = `otp-${crypto.randomUUID().slice(0, 8)}@nadi.test`

    await postJson(app, bindings, '/auth/sign-up/email', {
      name: 'Pak Slamet',
      email,
      password: 'PasswordKuat123!'
    })

    const initialOutbox = getTestEmailOutbox().filter((item) => item.to === email)
    expect(initialOutbox).toHaveLength(1)
    const verifyOtp = /\b\d{6}\b/.exec(initialOutbox[0]?.text ?? '')?.[0]
    expect(verifyOtp).toBeDefined()

    const cooldownBlocked = await postJson(app, bindings, '/auth/email-otp/send-verification-otp', {
      email,
      type: 'email-verification'
    })
    expect(cooldownBlocked.status).toBe(429)

    const verifyRes = await postJson(app, bindings, '/auth/email-otp/verify-email', {
      email,
      otp: verifyOtp
    })
    expect(verifyRes.status).toBe(200)
    const verifyBody = (await verifyRes.json()) as { status: boolean; token: string | null }
    expect(verifyBody.status).toBe(true)
    expect(verifyBody.token).toBeTruthy()
    expect(extractCookies(verifyRes)).toContain('better-auth.session_token=')

    clearTestEmailOutbox()
    const resendAfterVerified = await postJson(
      app,
      bindings,
      '/auth/email-otp/send-verification-otp',
      {
        email: `verified-${crypto.randomUUID().slice(0, 8)}@nadi.test`,
        type: 'email-verification'
      }
    )
    expect(resendAfterVerified.status).toBe(200)
    expect(getTestEmailOutbox()).toHaveLength(0)

    clearTestEmailOutbox()
    await postJson(app, bindings, '/auth/email-otp/send-verification-otp', {
      email,
      type: 'sign-in'
    })
    const signInOtp = /\b\d{6}\b/.exec(getTestEmailOutbox()[0]?.text ?? '')?.[0]
    expect(signInOtp).toBeDefined()

    const otpSignIn = await postJson(app, bindings, '/auth/sign-in/email-otp', {
      email,
      otp: signInOtp
    })
    expect(otpSignIn.status).toBe(200)
    expect(extractCookies(otpSignIn)).toContain('better-auth.session_token=')
  })
})

describe('Mode B tanpa email pribadi di workerd', () => {
  const bindings = getTestBindings()

  beforeAll(async () => prepareOtpTestEnv(bindings))
  beforeEach(() => clearTestEmailOutbox())

  it('membuat karyawan Mode B tanpa email pribadi dengan ID login .nadi.local otomatis', async () => {
    const app = createApiApp()
    const ownerEmail = `owner-noemail-${crypto.randomUUID().slice(0, 8)}@nadi.test`
    await postJson(app, bindings, '/auth/sign-up/email', {
      name: 'Bu Siti',
      email: ownerEmail,
      password: 'OwnerPassword123!'
    })
    await createDbClient(bindings.DB)
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.email, ownerEmail))

    const ownerCookie = extractCookies(
      await postJson(app, bindings, '/auth/sign-in/email', {
        email: ownerEmail,
        password: 'OwnerPassword123!'
      })
    )
    const wsRes = await postJson(
      app,
      bindings,
      '/workspaces',
      { name: 'Warung Siti', businessType: 'culinary' },
      ownerCookie
    )
    const roles = (
      (await wsRes.json()) as { data: { roles: Array<{ id: string; systemKey: string }> } }
    ).data.roles
    const cashierRole = roles.find((r) => r.systemKey === 'cashier')!

    const provRes = await postJson(
      app,
      bindings,
      '/members',
      {
        name: 'Pak Joko Kasir',
        temporaryPassword: 'TempPassword123!',
        roleId: cashierRole.id
      },
      ownerCookie
    )
    expect(provRes.status).toBe(201)
    const member = ((await provRes.json()) as { data: { email: string } }).data
    expect(member.email).toMatch(/^pak-joko-kasir\.[a-f0-9]+@warung-siti\.nadi\.local$/)

    clearTestEmailOutbox()
    await postJson(app, bindings, '/auth/email-otp/send-verification-otp', {
      email: member.email,
      type: 'sign-in'
    })
    expect(getTestEmailOutbox()).toHaveLength(0)

    const empCookie = extractCookies(
      await postJson(app, bindings, '/auth/sign-in/email', {
        email: member.email,
        password: 'TempPassword123!'
      })
    )
    const fpRes = await postJson(
      app,
      bindings,
      '/auth/first-password',
      { currentPassword: 'TempPassword123!', newPassword: 'JokoBaruPassword1!' },
      empCookie
    )
    expect(fpRes.status).toBe(200)
  })
})
