import { applyD1Migrations } from 'cloudflare:test'
import { desc, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { auditLogs, systemCronRuns, systemErrorEvents, workspaces } from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import { handleScheduledCron } from '@/server/modules/hitl/hitl-cron.service'
import {
  DEFAULT_PLATFORM_CONTROLS,
  getPlatformTestBindings,
  platformJsonReq,
  setupPlatformActors,
  type PlatformTestBindings
} from '../support/platform-fixture'

async function verifyTelemetryAndStuckFilter(bindings: PlatformTestBindings) {
  const app = createApiApp()
  const { adminCookie, workspaceId } = await setupPlatformActors(app, bindings)
  const db = createDbClient(bindings.DB)

  const reportRes = await platformJsonReq(app, bindings, 'POST', '/telemetry/client-error', {
    code: 'RENDER_ERROR',
    routePattern: '/dasbor/pemilik/kasir',
    digest: 'ERR-TEST-01',
    count: 1
  })
  expect(reportRes.status).toBe(202)

  const events = await db
    .select({ code: systemErrorEvents.code, source: systemErrorEvents.source })
    .from(systemErrorEvents)
    .orderBy(desc(systemErrorEvents.occurredAt))
    .limit(5)
  expect(events.some((e) => e.source === 'client_ui' && e.code === 'RENDER_ERROR')).toBe(true)

  const fiveDaysAgo = new Date(Date.now() - 5 * 86_400_000)
  await db.update(workspaces).set({ createdAt: fiveDaysAgo }).where(eq(workspaces.id, workspaceId))

  const stuckRes = await platformJsonReq(
    app,
    bindings,
    'GET',
    '/admin/workspaces?stuck=empty_catalog',
    undefined,
    adminCookie
  )
  expect(stuckRes.status).toBe(200)
  const stuckBody = (await stuckRes.json()) as { data: { items: Array<{ id: string }> } }
  expect(stuckBody.data.items.some((item) => item.id === workspaceId)).toBe(true)
}

async function verifyReadOnlyAndSignupToggle(
  app: ReturnType<typeof createApiApp>,
  bindings: PlatformTestBindings,
  actors: { adminCookie: string; ownerCookie: string; password: string }
) {
  const { adminCookie, ownerCookie, password } = actors
  expect(
    (await platformJsonReq(app, bindings, 'GET', '/admin/controls', undefined, ownerCookie)).status
  ).toBe(403)
  const safeRes = await platformJsonReq(
    app,
    bindings,
    'PATCH',
    '/admin/controls',
    {
      ...DEFAULT_PLATFORM_CONTROLS,
      supportWhatsapp: '081234567890',
      supportEmail: 'bantuan@nadipos.id'
    },
    adminCookie
  )
  expect(safeRes.status).toBe(200)
  const pubJson = (await (
    await platformJsonReq(app, bindings, 'GET', '/platform/status')
  ).json()) as {
    data: { supportContact: { whatsapp: string | null; email: string | null } }
  }
  expect(pubJson.data.supportContact).toEqual({
    whatsapp: '081234567890',
    email: 'bantuan@nadipos.id'
  })

  const noReauth = await platformJsonReq(
    app,
    bindings,
    'PATCH',
    '/admin/controls',
    { ...DEFAULT_PLATFORM_CONTROLS, maintenanceMode: 'read_only' },
    adminCookie
  )
  expect(noReauth.status).toBe(400)

  const roRes = await platformJsonReq(
    app,
    bindings,
    'PATCH',
    '/admin/controls',
    {
      ...DEFAULT_PLATFORM_CONTROLS,
      maintenanceMode: 'read_only',
      registrationEnabled: false,
      reason: 'Uji mode hanya baca',
      currentPassword: password
    },
    adminCookie
  )
  expect(roRes.status).toBe(200)
  expect(
    (await platformJsonReq(app, bindings, 'GET', '/catalog/products', undefined, ownerCookie))
      .status
  ).toBe(200)
  const mutateRes = await platformJsonReq(
    app,
    bindings,
    'POST',
    '/customers',
    { fullName: 'Gagal Simpan' },
    ownerCookie
  )
  expect(mutateRes.status).toBe(503)
  expect(((await mutateRes.json()) as { error: { code: string } }).error.code).toBe(
    'MAINTENANCE_READ_ONLY'
  )

  const signupRes = await platformJsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'User Baru',
    email: `blocked-${crypto.randomUUID().slice(0, 6)}@nadi.test`,
    password
  })
  expect(signupRes.status).toBe(403)
  expect(((await signupRes.json()) as { error: { code: string } }).error.code).toBe(
    'REGISTRATION_DISABLED'
  )
}

async function verifyFullMaintenanceAndCronSkip(
  app: ReturnType<typeof createApiApp>,
  bindings: PlatformTestBindings,
  actors: { adminCookie: string; ownerCookie: string; password: string }
) {
  const { adminCookie, ownerCookie, password } = actors
  const db = createDbClient(bindings.DB)
  const fullRes = await platformJsonReq(
    app,
    bindings,
    'PATCH',
    '/admin/controls',
    {
      ...DEFAULT_PLATFORM_CONTROLS,
      maintenanceMode: 'full',
      maintenanceMessage: 'Sedang migrasi sistem',
      reason: 'Pemeliharaan penuh',
      currentPassword: password
    },
    adminCookie
  )
  expect(fullRes.status).toBe(200)

  const blockedRes = await platformJsonReq(
    app,
    bindings,
    'GET',
    '/catalog/products',
    undefined,
    ownerCookie
  )
  expect(blockedRes.status).toBe(503)
  expect(((await blockedRes.json()) as { error: { code: string } }).error.code).toBe(
    'MAINTENANCE_MODE'
  )
  expect(
    (await platformJsonReq(app, bindings, 'GET', '/admin/summary', undefined, adminCookie)).status
  ).toBe(200)
  expect((await platformJsonReq(app, bindings, 'GET', '/health')).status).toBe(200)

  await handleScheduledCron('*/5 * * * *', bindings)
  const cronRows = await db
    .select({ status: systemCronRuns.status })
    .from(systemCronRuns)
    .orderBy(desc(systemCronRuns.startedAt))
    .limit(1)
  expect(cronRows[0]?.status).toBe('skipped_maintenance')

  const audits = await db
    .select({ action: auditLogs.action })
    .from(auditLogs)
    .where(eq(auditLogs.action, 'platform.controls_updated'))
  expect(audits.length).toBeGreaterThanOrEqual(3)

  expect(
    (
      await platformJsonReq(
        app,
        bindings,
        'PATCH',
        '/admin/controls',
        DEFAULT_PLATFORM_CONTROLS,
        adminCookie
      )
    ).status
  ).toBe(200)
}

async function verifyExpiredScheduleCanBeEnded(
  app: ReturnType<typeof createApiApp>,
  bindings: PlatformTestBindings,
  actors: { adminCookie: string; password: string }
) {
  const startAt = new Date(Date.now() - 60_000).toISOString()
  const patch = (body: Record<string, unknown>) =>
    platformJsonReq(app, bindings, 'PATCH', '/admin/controls', body, actors.adminCookie)
  const readControls = async (res: Response) =>
    ((await res.json()) as { data: { maintenanceMode: string; effectiveMaintenanceMode: string } })
      .data

  const scheduled = await patch({
    ...DEFAULT_PLATFORM_CONTROLS,
    maintenanceScheduledStartAt: startAt,
    maintenanceScheduledMode: 'full',
    reason: 'Uji jadwal',
    currentPassword: actors.password
  })
  expect(await readControls(scheduled)).toMatchObject({
    maintenanceMode: 'normal',
    effectiveMaintenanceMode: 'full'
  })
  expect(await readControls(await patch(DEFAULT_PLATFORM_CONTROLS))).toMatchObject({
    effectiveMaintenanceMode: 'normal'
  })
}

describe('Kontrol Platform, Mode Pemeliharaan, dan Telemetri', () => {
  const bindings = getPlatformTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menerima telemetri error klien dan mendukung filter stuck server-side', async () => {
    await verifyTelemetryAndStuckFilter(bindings)
  })

  it('menegakkan re-auth kontrol, mode hanya baca, mode penuh, pendaftaran tutup, dan skip cron', async () => {
    const app = createApiApp()
    const actors = await setupPlatformActors(app, bindings)
    await verifyReadOnlyAndSignupToggle(app, bindings, actors)
    await verifyFullMaintenanceAndCronSkip(app, bindings, actors)
    await verifyExpiredScheduleCanBeEnded(app, bindings, actors)
  })

  it('mengambil versi aplikasi dari metadata deploy Cloudflare', async () => {
    const app = createApiApp()
    const readVersion = async (env: PlatformTestBindings) =>
      (
        (await (await platformJsonReq(app, env, 'GET', '/platform/status')).json()) as {
          data: { appVersion: string }
        }
      ).data.appVersion
    expect(await readVersion({ ...bindings, CF_VERSION_METADATA: { id: 'versi-a' } })).toBe(
      'versi-a'
    )
    expect(await readVersion(bindings)).toBe('local')
  })
})
