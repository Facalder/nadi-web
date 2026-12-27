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

async function setupStore(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', { name: 'Pemilik', email, password })
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
  const cookie = extractCookies(
    await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', { email, password })
  )
  await jsonReq(
    app,
    bindings,
    'POST',
    '/workspaces',
    { name: 'Kedai Operasional', businessType: 'coffee_shop' },
    cookie
  )
  const prodRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/catalog/products',
    {
      name: 'Es Kopi Susu',
      category: 'Minuman',
      requiresKitchen: true,
      sellPriceIdr: 22000,
      costPriceIdr: 8000,
      stockQty: 50
    },
    cookie
  )
  const productId = ((await prodRes.json()) as { data: { id: string } }).data.id
  return { cookie, productId }
}

const bindings = getTestBindings()

beforeAll(async () => {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  resetServerEnvCache()
  await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
})

describe('Disambiguasi pelanggan & validasi shift tunai POS', () => {
  it('menormalisasi WA unik, mengunci tunai tanpa shift, dan menerbitkan nomor antrean harian', async () => {
    const app = createApiApp()
    const { cookie, productId } = await setupStore(app, bindings)

    expect(
      (await jsonReq(app, bindings, 'POST', '/customers', { fullName: 'Siti' }, cookie)).status
    ).toBe(422)
    const c1 = await jsonReq(
      app,
      bindings,
      'POST',
      '/customers',
      { fullName: 'Siti', phone: '+62 812-3456-7890' },
      cookie
    )
    expect(c1.status).toBe(201)
    const c1Data = ((await c1.json()) as { data: { id: string; phone: string } }).data
    expect(c1Data.phone).toBe('081234567890')
    expect(
      (
        await jsonReq(
          app,
          bindings,
          'POST',
          '/customers',
          { fullName: 'Siti B', phone: '081234567890' },
          cookie
        )
      ).status
    ).toBe(409)

    const cashBlocked = await jsonReq(
      app,
      bindings,
      'POST',
      '/pos/transactions',
      { paymentMethod: 'cash', amountPaidIdr: 22000, items: [{ productId, qty: 1 }] },
      cookie
    )
    expect(cashBlocked.status).toBe(409)
    expect(((await cashBlocked.json()) as { error: { code: string } }).error.code).toBe(
      'SHIFT_REQUIRED_FOR_CASH'
    )

    const qris = await jsonReq(
      app,
      bindings,
      'POST',
      '/pos/transactions',
      {
        orderType: 'takeaway',
        customerName: 'Tamu A',
        paymentMethod: 'qris',
        paymentReference: 'QR-9901',
        amountPaidIdr: 22000,
        items: [{ productId, qty: 1 }]
      },
      cookie
    )
    expect(qris.status).toBe(201)
    const tx1 = (
      (await qris.json()) as {
        data: {
          queueNumber: number
          customerName: string
          paymentReference: string
          items: Array<{ productCategory: string }>
        }
      }
    ).data
    expect(tx1).toMatchObject({
      queueNumber: 1,
      customerName: 'Tamu A',
      paymentReference: 'QR-9901'
    })
    expect(tx1.items[0]?.productCategory).toBe('Minuman')

    await jsonReq(app, bindings, 'POST', '/pos/shifts/open', { openingCashIdr: 100000 }, cookie)
    const cash = await jsonReq(
      app,
      bindings,
      'POST',
      '/pos/transactions',
      {
        orderType: 'dine_in',
        tableLabel: '4',
        customerId: c1Data.id,
        paymentMethod: 'cash',
        amountPaidIdr: 25000,
        items: [{ productId, qty: 1 }]
      },
      cookie
    )
    expect(cash.status).toBe(201)
    expect(
      ((await cash.json()) as { data: { queueNumber: number; customerName: string } }).data
    ).toMatchObject({ queueNumber: 2, customerName: 'Siti' })
  })
})

describe('Antrean dapur: undo status, recall 60 menit, dan daftar dibatalkan', () => {
  it('mengizinkan mundur tahap, panggil ulang selesai, dan melaporkan pesanan yang di-void', async () => {
    const app = createApiApp()
    const { cookie, productId } = await setupStore(app, bindings)
    const r1 = await jsonReq(
      app,
      bindings,
      'POST',
      '/pos/transactions',
      {
        orderType: 'takeaway',
        customerName: 'Pemesan 1',
        paymentMethod: 'qris',
        amountPaidIdr: 22000,
        items: [{ productId, qty: 1 }]
      },
      cookie
    )
    const r2 = await jsonReq(
      app,
      bindings,
      'POST',
      '/pos/transactions',
      {
        orderType: 'dine_in',
        tableLabel: '2',
        customerName: 'Pemesan 2',
        paymentMethod: 'qris',
        amountPaidIdr: 22000,
        items: [{ productId, qty: 1 }]
      },
      cookie
    )
    const tx1Id = ((await r1.json()) as { data: { id: string } }).data.id
    const tx2Id = ((await r2.json()) as { data: { id: string } }).data.id

    const readMarker = async () => {
      const res = await jsonReq(app, bindings, 'GET', '/pos/kitchen/pulse', undefined, cookie)
      return ((await res.json()) as { data: { marker: string } }).data.marker
    }
    const markerBefore = await readMarker()
    expect(await readMarker()).toBe(markerBefore)

    for (const status of ['preparing', 'queued', 'completed', 'ready'] as const) {
      const res = await jsonReq(
        app,
        bindings,
        'PATCH',
        `/pos/kitchen/${tx1Id}/status`,
        { fulfillmentStatus: status },
        cookie
      )
      expect(res.status).toBe(200)
    }

    await jsonReq(
      app,
      bindings,
      'POST',
      `/pos/transactions/${tx2Id}/void`,
      { reason: 'Pembeli batal pesan' },
      cookie
    )
    expect(await readMarker()).not.toBe(markerBefore)
    const voidedFeed = await jsonReq(app, bindings, 'GET', '/pos/kitchen/voided', undefined, cookie)
    expect(voidedFeed.status).toBe(200)
    const voidedList = (
      (await voidedFeed.json()) as { data: Array<{ id: string; voidReason: string }> }
    ).data
    expect(voidedList.some((o) => o.id === tx2Id && o.voidReason === 'Pembeli batal pesan')).toBe(
      true
    )
  })
})
