import { applyD1Migrations } from 'cloudflare:test'
import { and, eq } from 'drizzle-orm'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import {
  auditLogs,
  notificationPreferences,
  platformBroadcastDeliveries,
  platformBroadcasts,
  user,
  workspaces
} from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import { clearTestEmailOutbox, getTestEmailOutbox } from '@/server/mail/resend'
import { deliverDueBroadcastsSafe } from '@/server/modules/broadcasts/broadcasts-delivery.service'
import type { BroadcastDto, BroadcastOverviewDto } from '@/shared/broadcast-schemas'
import {
  getPlatformTestBindings,
  platformJsonReq,
  setupPlatformActors,
  type PlatformTestBindings
} from '../support/platform-fixture'

type Actors = Awaited<ReturnType<typeof setupPlatformActors>>

const CONTENT = {
  kind: 'service_info',
  subject: 'Info layanan Nadi Web',
  message: 'Paragraf pertama untuk pemilik toko.\n\nParagraf kedua dengan <b>teks</b> biasa.'
}

async function readData<T>(res: Response): Promise<T> {
  return ((await res.json()) as { data: T }).data
}

async function seedOwners(bindings: PlatformTestBindings, total: number): Promise<string[]> {
  const db = createDbClient(bindings.DB)
  const ids = Array.from({ length: total }, () => crypto.randomUUID())
  for (const id of ids) {
    await db.batch([
      db.insert(user).values({
        id,
        name: 'Pemilik',
        email: `owner-${id}@nadi.test`,
        emailVerified: true
      }),
      db.insert(workspaces).values({
        id,
        ownerId: id,
        name: 'Toko Uji',
        slug: `toko-${id}`,
        businessType: 'coffee_shop'
      })
    ])
  }
  return ids
}

const bindings = getPlatformTestBindings()
const app = createApiApp()
let actors: Actors

beforeAll(async () => {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  resetServerEnvCache()
  await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  actors = await setupPlatformActors(app, bindings)
})

beforeEach(async () => {
  const db = createDbClient(bindings.DB)
  await db.update(workspaces).set({ status: 'suspended' })
  await db.update(platformBroadcasts).set({ status: 'cancelled' })
  clearTestEmailOutbox()
})

afterEach(() => vi.unstubAllGlobals())

function send(
  overrides: Record<string, unknown> = {},
  env: PlatformTestBindings = bindings,
  cookie = actors.adminCookie
) {
  return platformJsonReq(
    app,
    env,
    'POST',
    '/admin/broadcasts',
    { ...CONTENT, id: crypto.randomUUID(), currentPassword: actors.password, ...overrides },
    cookie
  )
}

describe('Penerima email massal', () => {
  it('hanya mengirim ke pemilik terverifikasi dengan toko aktif dan mencatat audit', async () => {
    const db = createDbClient(bindings.DB)
    const [active, unverified, banned, deleted, suspended, synthetic] = await seedOwners(
      bindings,
      6
    )
    await db.update(user).set({ emailVerified: false }).where(eq(user.id, unverified))
    await db.update(user).set({ banned: true }).where(eq(user.id, banned))
    await db.update(user).set({ deletedAt: new Date() }).where(eq(user.id, deleted))
    await db
      .update(workspaces)
      .set({ status: 'suspended' })
      .where(eq(workspaces.ownerId, suspended))
    await db.update(user).set({ email: 'kasir@toko.nadi.local' }).where(eq(user.id, synthetic))

    const res = await send()
    expect(res.status).toBe(201)
    const created = await readData<BroadcastDto>(res)
    expect(created).toMatchObject({ status: 'completed', recipientCount: 1, sentCount: 1 })
    expect(getTestEmailOutbox().map((mail) => mail.to)).toEqual([`owner-${active}@nadi.test`])
    expect(getTestEmailOutbox()[0].html).not.toContain('<b>teks</b>')

    const audits = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(eq(auditLogs.entityId, created.id))
    expect(audits).toEqual([{ action: 'platform.broadcast_created' }])
  })

  it('menolak selain super admin, kata sandi salah, dan tidak mengirim ganda', async () => {
    await seedOwners(bindings, 1)
    expect((await send({}, bindings, actors.ownerCookie)).status).toBe(403)
    expect((await send({ currentPassword: 'SalahSekali123!' })).status).toBe(400)
    expect(getTestEmailOutbox()).toHaveLength(0)

    const id = crypto.randomUUID()
    expect((await send({ id })).status).toBe(201)
    expect((await send({ id })).status).toBe(201)
    expect((await send({ id, subject: 'Judul yang berbeda' })).status).toBe(409)
    expect(getTestEmailOutbox()).toHaveLength(1)
  })

  it('menghormati pilihan berhenti menerima kabar fitur, tetapi tidak untuk info layanan', async () => {
    const [muted] = await seedOwners(bindings, 2)
    await createDbClient(bindings.DB)
      .insert(notificationPreferences)
      .values({ userId: muted, workspaceId: muted, mutedCategoriesJson: '["product_update"]' })

    const overview = await readData<BroadcastOverviewDto>(
      await platformJsonReq(
        app,
        bindings,
        'GET',
        '/admin/broadcasts',
        undefined,
        actors.adminCookie
      )
    )
    expect(overview.audience).toEqual({ maintenance: 2, service_info: 2, product_update: 1 })
    await send({ kind: 'product_update' })
    expect(getTestEmailOutbox()).toHaveLength(1)
    expect(getTestEmailOutbox()[0].html).toContain('notifikasi')
  })
})

describe('Pengiriman ulang email massal', () => {
  it('melanjutkan setelah kuota habis dan memakai kunci yang sama setelah galat jaringan', async () => {
    await seedOwners(bindings, 2)
    const live = { ...bindings, RESEND_API_KEY: 're_test' }
    const keys: Array<string | null> = []
    const replies: Array<() => Response> = [
      () => Response.json({ name: 'daily_quota_exceeded' }, { status: 429 }),
      () => {
        throw new TypeError('koneksi putus')
      },
      () => Response.json({ data: [] })
    ]
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      keys.push(new Headers(init.headers).get('Idempotency-Key'))
      return replies[keys.length - 1]()
    })

    const queued = await readData<BroadcastDto>(await send({}, live))
    expect(queued).toMatchObject({
      status: 'sending',
      waitingCount: 2,
      lastErrorCode: 'daily_quota_exceeded'
    })
    await deliverDueBroadcastsSafe(live)
    await deliverDueBroadcastsSafe(live)

    expect(keys).toHaveLength(3)
    expect(keys[1]).not.toBe(keys[0])
    expect(keys[2]).toBe(keys[1])
    const rows = await createDbClient(bindings.DB)
      .select({ status: platformBroadcasts.status })
      .from(platformBroadcasts)
      .where(eq(platformBroadcasts.id, queued.id))
    expect(rows).toEqual([{ status: 'completed' }])
  })

  it('memecah kiriman bila satu alamat ditolak dan hanya menandai alamat itu gagal', async () => {
    const ids = await seedOwners(bindings, 12)
    const badEmail = `owner-${ids[0]}@nadi.test`
    const live = { ...bindings, RESEND_API_KEY: 're_test' }
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) =>
      String(init.body).includes(badEmail)
        ? Response.json({ name: 'validation_error' }, { status: 422 })
        : Response.json({ data: [] })
    )
    const created = await readData<BroadcastDto>(await send({}, live))
    await deliverDueBroadcastsSafe(live)

    const failed = await createDbClient(bindings.DB)
      .select({ userId: platformBroadcastDeliveries.userId })
      .from(platformBroadcastDeliveries)
      .where(
        and(
          eq(platformBroadcastDeliveries.broadcastId, created.id),
          eq(platformBroadcastDeliveries.status, 'failed')
        )
      )
    expect(failed).toEqual([{ userId: ids[0] }])
  })

  it('menghentikan sisa pengiriman', async () => {
    await seedOwners(bindings, 1)
    const live = { ...bindings, RESEND_API_KEY: 're_test' }
    const fetchMock = vi.fn(async () =>
      Response.json({ name: 'daily_quota_exceeded' }, { status: 429 })
    )
    vi.stubGlobal('fetch', fetchMock)
    const queued = await readData<BroadcastDto>(await send({}, live))
    const stopped = await readData<BroadcastDto>(
      await platformJsonReq(
        app,
        bindings,
        'POST',
        `/admin/broadcasts/${queued.id}/cancel`,
        undefined,
        actors.adminCookie
      )
    )
    expect(stopped).toMatchObject({ status: 'cancelled', waitingCount: 0, skippedCount: 1 })
    await deliverDueBroadcastsSafe(live)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
