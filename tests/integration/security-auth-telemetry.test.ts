import { applyD1Migrations } from 'cloudflare:test'
import { eq } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { rateLimitBuckets, systemErrorEvents, user } from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import { clearTestEmailOutbox, getTestEmailOutbox } from '@/server/mail/resend'
import { purgeTelemetryRetentionSafe } from '@/server/modules/platform/platform-telemetry.service'
import {
  DEFAULT_PLATFORM_CONTROLS,
  getPlatformTestBindings,
  platformJsonReq,
  platformJsonReqWithIp,
  setupPlatformActors,
  type PlatformTestBindings
} from '../support/platform-fixture'

async function verifyConcurrentBruteForceBlocked(bindings: PlatformTestBindings) {
  const strictBindings: PlatformTestBindings = { ...bindings, AUTH_RATE_LIMIT_PER_MIN: '5' }
  const app = createApiApp()
  const targetEmail = `brute-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const responses = await Promise.all(
    Array.from({ length: 15 }, (_, idx) =>
      platformJsonReqWithIp(
        app,
        strictBindings,
        'POST',
        '/auth/sign-in/email',
        { email: targetEmail, password: 'WrongPassword1!' },
        `198.51.100.${idx + 1}`
      )
    )
  )
  expect(responses.filter((r) => r.status === 429).length).toBeGreaterThanOrEqual(10)
}

async function verifyAuthAllowlistAndResetThrottle(bindings: PlatformTestBindings) {
  const app = createApiApp()
  const db = createDbClient(bindings.DB)
  const email = `reset-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  await platformJsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Reset',
    email,
    password: 'StrongPassword123!'
  })
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, email))
  clearTestEmailOutbox()

  expect(
    (await platformJsonReq(app, bindings, 'POST', '/auth/forget-password', { email })).status
  ).toBe(404)
  expect(
    (await platformJsonReq(app, bindings, 'POST', '/auth/send-verification-email', { email }))
      .status
  ).toBe(404)

  const resets = await Promise.all(
    Array.from({ length: 5 }, () =>
      platformJsonReq(app, bindings, 'POST', '/auth/request-password-reset', {
        email,
        redirectTo: 'http://localhost:3000/atur-ulang-kata-sandi'
      })
    )
  )
  expect(resets.filter((r) => r.status === 429).length).toBe(4)
  expect(getTestEmailOutbox().filter((m) => m.to === email).length).toBe(1)
}

async function verifyTelemetryDedupAndPurge(bindings: PlatformTestBindings) {
  const app = createApiApp()
  const { adminCookie, ownerCookie, password } = await setupPlatformActors(app, bindings)
  const db = createDbClient(bindings.DB)
  await platformJsonReq(
    app,
    bindings,
    'PATCH',
    '/admin/controls',
    {
      ...DEFAULT_PLATFORM_CONTROLS,
      maintenanceMode: 'full',
      reason: 'Uji log',
      currentPassword: password
    },
    adminCookie
  )
  for (let i = 0; i < 5; i += 1) {
    const res = await platformJsonReq(
      app,
      bindings,
      'GET',
      '/catalog/products',
      undefined,
      ownerCookie
    )
    expect(res.status).toBe(503)
  }
  const maintErrors = await db
    .select({ id: systemErrorEvents.id })
    .from(systemErrorEvents)
    .where(eq(systemErrorEvents.code, 'MAINTENANCE_MODE'))
  expect(maintErrors).toHaveLength(0)

  await platformJsonReq(
    app,
    bindings,
    'PATCH',
    '/admin/controls',
    DEFAULT_PLATFORM_CONTROLS,
    adminCookie
  )
  const uniqueRoute = `/dasbor/pemilik/dedup-${crypto.randomUUID().slice(0, 6)}`
  for (let i = 0; i < 4; i += 1) {
    const res = await platformJsonReq(app, bindings, 'POST', '/telemetry/client-error', {
      code: 'RENDER_ERROR',
      routePattern: uniqueRoute,
      count: 1
    })
    expect(res.status).toBe(202)
  }
  const grouped = await db
    .select({ count: systemErrorEvents.occurrenceCount })
    .from(systemErrorEvents)
    .where(eq(systemErrorEvents.routePattern, uniqueRoute))
  expect(grouped).toHaveLength(1)
  expect(grouped[0]?.count).toBe(4)

  const oldBucketKey = `expired:${crypto.randomUUID()}`
  await db
    .insert(rateLimitBuckets)
    .values({ bucketKey: oldBucketKey, hits: 1, resetAt: Date.now() - 45 * 86_400_000 })
  await purgeTelemetryRetentionSafe(bindings, new Date())
  const remaining = await db
    .select({ bucketKey: rateLimitBuckets.bucketKey })
    .from(rateLimitBuckets)
    .where(eq(rateLimitBuckets.bucketKey, oldBucketKey))
  expect(remaining).toHaveLength(0)
}

describe('Keamanan Auth Rate Limit, Allowlist, dan Telemetri', () => {
  const bindings = getPlatformTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  beforeEach(() => clearTestEmailOutbox())

  it('menahan brute-force login paralel di D1 per IP dan per akun', async () => {
    await verifyConcurrentBruteForceBlocked(bindings)
  })

  it('menutup jalur auth liar dan membatasi reset password paralel per email', async () => {
    await verifyAuthAllowlistAndResetThrottle(bindings)
  })

  it('mencegah banjir log error maintenance, menggabungkan duplikat, dan membersihkan data lama', async () => {
    await verifyTelemetryDedupAndPurge(bindings)
  })
})
