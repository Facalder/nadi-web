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

async function setupForecastOwner(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Forecast',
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
  await jsonReq(
    app,
    bindings,
    'POST',
    '/workspaces',
    { name: 'Kedai Prediksi', businessType: 'coffee_shop' },
    ownerCookie
  )
  return ownerCookie
}

const bindings = getTestBindings()

beforeAll(async () => {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  resetServerEnvCache()
  await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
})

describe('Modul forecast (kalender bisnis Indonesia, rollups, dan proyeksi permintaan)', () => {
  it('menjalankan seed kalender, checkout POS -> rollup, generate proyeksi, dan daftar rollup', async () => {
    const app = createApiApp()
    const ownerCookie = await setupForecastOwner(app, bindings)

    const seedCalRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/forecast/calendar/seed-indonesia',
      undefined,
      ownerCookie
    )
    expect(seedCalRes.status).toBe(201)
    expect(
      ((await seedCalRes.json()) as { data: { insertedCount: number } }).data.insertedCount
    ).toBe(5)

    const calRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/forecast/calendar',
      {
        eventDate: '2026-12-23',
        title: 'Promo Akhir Tahun',
        eventCategory: 'local_event',
        impactWeightBps: 14000
      },
      ownerCookie
    )
    expect(calRes.status).toBe(201)
    const eventId = ((await calRes.json()) as { data: { id: string } }).data.id

    const prodRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/products',
      {
        name: 'Kopi Susu Botol 1L',
        sellPriceIdr: 85000,
        costPriceIdr: 40000,
        stockQty: 8,
        minStockThreshold: 4
      },
      ownerCookie
    )
    const prodId = ((await prodRes.json()) as { data: { id: string } }).data.id

    await jsonReq(
      app,
      bindings,
      'POST',
      '/pos/transactions',
      { paymentMethod: 'qris', amountPaidIdr: 340000, items: [{ productId: prodId, qty: 4 }] },
      ownerCookie
    )

    const genRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/forecast/generate',
      { horizonDays: 7, horizonType: 'daily' },
      ownerCookie
    )
    expect(genRes.status).toBe(201)
    const genBody = (
      (await genRes.json()) as { data: { generatedCount: number; highStockoutRiskCount: number } }
    ).data
    expect(genBody.generatedCount).toBe(7)
    expect(genBody.highStockoutRiskCount).toBeGreaterThanOrEqual(1)

    const listRes = await jsonReq(app, bindings, 'GET', '/forecast?limit=5', undefined, ownerCookie)
    expect(listRes.status).toBe(200)
    expect(((await listRes.json()) as { data: { items: unknown[] } }).data.items).toHaveLength(5)

    const rollupsRes = await jsonReq(
      app,
      bindings,
      'GET',
      '/forecast/rollups?days=7',
      undefined,
      ownerCookie
    )
    expect(rollupsRes.status).toBe(200)
    expect(
      ((await rollupsRes.json()) as { data: Array<{ unitsSold: number }> }).data[0]?.unitsSold
    ).toBe(4)

    expect(
      (
        await jsonReq(
          app,
          bindings,
          'DELETE',
          `/forecast/calendar/${eventId}`,
          undefined,
          ownerCookie
        )
      ).status
    ).toBe(200)
  })
})

describe('Kalender toko (rentang tanggal, agenda bulanan, dan paginasi)', () => {
  it('mengambil agenda per rentang tanggal, memuat agenda bulanan, dan membagi halaman tanpa celah', async () => {
    const app = createApiApp()
    const ownerCookie = await setupForecastOwner(app, bindings)
    const addEvent = (eventDate: string, title: string, isRecurringMonthly = false) =>
      jsonReq(
        app,
        bindings,
        'POST',
        '/forecast/calendar',
        { eventDate, title, eventCategory: 'local_event', isRecurringMonthly },
        ownerCookie
      )
    await addEvent('2031-06-20', 'Agenda C')
    await addEvent('2031-06-10', 'Agenda A')
    await addEvent('2031-06-20', 'Agenda D')
    await addEvent('2031-06-15', 'Agenda B')
    await addEvent('2031-08-01', 'Agenda Agustus')
    await addEvent('2031-01-05', 'Arisan Bulanan', true)
    await addEvent('2031-09-05', 'Arisan Mulai September', true)

    const get = (query: string) =>
      jsonReq(app, bindings, 'GET', `/forecast/calendar?${query}`, undefined, ownerCookie)
    const list = async (query: string) => {
      const res = await get(query)
      expect(res.status).toBe(200)
      return (
        (await res.json()) as {
          data: { items: Array<{ title: string }>; nextCursor: string | null; hasMore: boolean }
        }
      ).data
    }

    const june = await list('fromDate=2031-06-01&toDate=2031-06-30&limit=100')
    expect(june.items.map((item) => item.title).sort()).toEqual([
      'Agenda A',
      'Agenda B',
      'Agenda C',
      'Agenda D',
      'Arisan Bulanan'
    ])

    const seen: string[] = []
    let cursor: string | null = null
    do {
      const page: Awaited<ReturnType<typeof list>> = await list(
        `limit=2${cursor ? `&cursor=${cursor}` : ''}`
      )
      seen.push(...page.items.map((item) => item.title))
      cursor = page.nextCursor
    } while (cursor)
    expect(seen).toHaveLength(7)
    expect(new Set(seen).size).toBe(7)
    expect(seen.slice(0, 3)).toEqual(['Arisan Bulanan', 'Agenda A', 'Agenda B'])

    expect((await get('cursor=1766500000000_abc')).status).toBe(400)
  })

  it('tidak menggandakan gajian bulanan saat libur diisi lagi di tahun berikutnya', async () => {
    const app = createApiApp()
    const ownerCookie = await setupForecastOwner(app, bindings)
    await jsonReq(
      app,
      bindings,
      'POST',
      '/forecast/calendar',
      {
        eventDate: '2025-01-25',
        title: 'Tanggal Gajian Akhir Bulan',
        eventCategory: 'payday',
        isRecurringMonthly: true
      },
      ownerCookie
    )
    const seedRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/forecast/calendar/seed-indonesia',
      undefined,
      ownerCookie
    )
    expect(((await seedRes.json()) as { data: { insertedCount: number } }).data.insertedCount).toBe(
      4
    )
  })
})
