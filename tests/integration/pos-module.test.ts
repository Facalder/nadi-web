import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { dailySalesRollups, products, user } from '@/server/db/schema'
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

async function setupPosFixture(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik POS',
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
    { name: 'Kedai POS', businessType: 'coffee_shop' },
    ownerCookie
  )
  const workspaceId = ((await wsRes.json()) as { data: { workspace: { id: string } } }).data
    .workspace.id

  const rawRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/catalog/products',
    {
      name: 'Susu Segar',
      itemType: 'raw_material',
      unit: 'ml',
      sellPriceIdr: 0,
      stockQty: 1000,
      minStockThreshold: 50
    },
    ownerCookie
  )
  const rawId = ((await rawRes.json()) as { data: { id: string } }).data.id

  const menuRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/catalog/products',
    {
      name: 'Es Kopi Susu',
      requiresKitchen: true,
      sellPriceIdr: 25000,
      costPriceIdr: 10000,
      stockQty: 10,
      ingredients: [{ ingredientId: rawId, qtyRequired: 150 }]
    },
    ownerCookie
  )
  const menuId = ((await menuRes.json()) as { data: { id: string } }).data.id
  return { ownerCookie, workspaceId, rawId, menuId }
}

describe('Modul pos (checkout idempoten, resep, dapur)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('memotong bahan baku tanpa naikkan catalogVersion dan mendukung idempotency', async () => {
    const app = createApiApp()
    const { ownerCookie, rawId, menuId } = await setupPosFixture(app, bindings)

    const shiftRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/pos/shifts/open',
      { openingCashIdr: 200000 },
      ownerCookie
    )
    const shiftId = ((await shiftRes.json()) as { data: { id: string } }).data.id
    const key = `pos-${crypto.randomUUID()}`
    const payload = {
      shiftId,
      orderType: 'dine_in',
      paymentMethod: 'cash',
      amountPaidIdr: 50000,
      idempotencyKey: key,
      items: [{ productId: menuId, qty: 2 }]
    }

    const txRes1 = await jsonReq(app, bindings, 'POST', '/pos/transactions', payload, ownerCookie)
    expect(txRes1.status).toBe(201)
    const tx = (
      (await txRes1.json()) as {
        data: { id: string; totalIdr: number; fulfillmentStatus: string }
      }
    ).data
    expect(tx.totalIdr).toBe(50000)
    expect(tx.fulfillmentStatus).toBe('queued')

    const txRes2 = await jsonReq(app, bindings, 'POST', '/pos/transactions', payload, ownerCookie)
    expect(txRes2.status).toBe(200)
    expect(((await txRes2.json()) as { data: { id: string } }).data.id).toBe(tx.id)

    const db = createDbClient(bindings.DB)
    const rawAfter = await db
      .select({ stockQty: products.stockQty, catalogVersion: products.catalogVersion })
      .from(products)
      .where(eq(products.id, rawId))
    expect(rawAfter[0]?.stockQty).toBe(700)
    expect(rawAfter[0]?.catalogVersion).toBe(1)

    const kitchenRes = await jsonReq(app, bindings, 'GET', '/pos/kitchen', undefined, ownerCookie)
    expect(kitchenRes.status).toBe(200)
    expect(((await kitchenRes.json()) as { data: Array<{ id: string }> }).data).toHaveLength(1)

    expect(
      (
        await jsonReq(
          app,
          bindings,
          'PATCH',
          `/pos/kitchen/${tx.id}/status`,
          { fulfillmentStatus: 'preparing' },
          ownerCookie
        )
      ).status
    ).toBe(200)
  })
})

describe('Modul pos (tutup shift, void transaksi, cashflow)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menghitung variance shift, void mengembalikan stok & rollup, dan mencatat cashflow', async () => {
    const app = createApiApp()
    const { ownerCookie, workspaceId, rawId, menuId } = await setupPosFixture(app, bindings)

    const shiftId = (
      (await (
        await jsonReq(
          app,
          bindings,
          'POST',
          '/pos/shifts/open',
          { openingCashIdr: 200000 },
          ownerCookie
        )
      ).json()) as { data: { id: string } }
    ).data.id
    const txId = (
      (await (
        await jsonReq(
          app,
          bindings,
          'POST',
          '/pos/transactions',
          {
            shiftId,
            paymentMethod: 'cash',
            amountPaidIdr: 50000,
            items: [{ productId: menuId, qty: 2 }]
          },
          ownerCookie
        )
      ).json()) as { data: { id: string } }
    ).data.id

    const closeRes = await jsonReq(
      app,
      bindings,
      'POST',
      `/pos/shifts/${shiftId}/close`,
      { actualCashIdr: 245000 },
      ownerCookie
    )
    expect(closeRes.status).toBe(200)
    const closed = (
      (await closeRes.json()) as { data: { expectedCashIdr: number; varianceIdr: number } }
    ).data
    expect(closed.expectedCashIdr).toBe(250000)
    expect(closed.varianceIdr).toBe(-5000)

    const voidRes = await jsonReq(
      app,
      bindings,
      'POST',
      `/pos/transactions/${txId}/void`,
      { reason: 'Salah input pesanan', refundOutsideDrawer: true },
      ownerCookie
    )
    expect(voidRes.status).toBe(200)

    const db = createDbClient(bindings.DB)
    const rawRestored = await db
      .select({ stockQty: products.stockQty })
      .from(products)
      .where(eq(products.id, rawId))
    expect(rawRestored[0]?.stockQty).toBe(1000)
    const rollups = await db
      .select({ unitsSold: dailySalesRollups.unitsSold })
      .from(dailySalesRollups)
      .where(eq(dailySalesRollups.workspaceId, workspaceId))
    expect(rollups[0]?.unitsSold).toBe(0)

    const cfRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/pos/cashflow',
      {
        entryType: 'expense',
        category: 'operasional',
        description: 'Beli es batu',
        amountIdr: 15000
      },
      ownerCookie
    )
    expect(cfRes.status).toBe(201)
  })
})
