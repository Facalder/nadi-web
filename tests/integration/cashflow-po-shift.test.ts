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

function req(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings,
  method: 'GET' | 'POST',
  path: string,
  cookie?: string,
  body?: Record<string, unknown>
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

async function setupFixture(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const email = `cf-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await req(app, bindings, 'POST', '/auth/sign-up/email', undefined, {
    name: 'Pemilik Kas',
    email,
    password
  })
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
  const cookie = extractCookies(
    await req(app, bindings, 'POST', '/auth/sign-in/email', undefined, { email, password })
  )
  await req(app, bindings, 'POST', '/workspaces', cookie, {
    name: 'Kedai Arus Kas',
    businessType: 'coffee_shop'
  })
  const supRes = await req(app, bindings, 'POST', '/catalog/suppliers', cookie, {
    name: 'CV Bahan Prima',
    leadTimeDays: 2
  })
  const supplierId = ((await supRes.json()) as { data: { id: string } }).data.id
  const prodRes = await req(app, bindings, 'POST', '/catalog/products', cookie, {
    name: 'Kopi Susu',
    sellPriceIdr: 30000,
    costPriceIdr: 12000,
    stockQty: 50
  })
  const productId = ((await prodRes.json()) as { data: { id: string } }).data.id
  return { cookie, supplierId, productId }
}

async function createAndReceivePo(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings,
  cookie: string,
  params: {
    poNumber: string
    supplierId: string
    productId: string
    qty: number
    cost: number
    recordCashflow?: boolean
  }
) {
  const poRes = await req(app, bindings, 'POST', '/catalog/purchase-orders', cookie, {
    poNumber: params.poNumber,
    supplierId: params.supplierId,
    issueNow: true,
    items: [{ productId: params.productId, qtyOrdered: params.qty, unitCostIdr: params.cost }]
  })
  expect(poRes.status).toBe(201)
  const poId = ((await poRes.json()) as { data: { id: string } }).data.id
  const suffix = params.recordCashflow === false ? '?recordCashflow=false' : ''
  const recvRes = await req(
    app,
    bindings,
    'POST',
    `/catalog/purchase-orders/${poId}/receive${suffix}`,
    cookie,
    {}
  )
  expect(recvRes.status).toBe(200)
  return poId
}

describe('Integrasi cashflow: PO otomatis', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('mencatat pengeluaran otomatis saat PO diterima dan menghormati recordCashflow=false', async () => {
    const app = createApiApp()
    const { cookie, supplierId, productId } = await setupFixture(app, bindings)
    const po1Id = await createAndReceivePo(app, bindings, cookie, {
      poNumber: 'PO-CF-01',
      supplierId,
      productId,
      qty: 10,
      cost: 12000
    })
    const po2Id = await createAndReceivePo(app, bindings, cookie, {
      poNumber: 'PO-CF-02',
      supplierId,
      productId,
      qty: 5,
      cost: 10000,
      recordCashflow: false
    })
    const listRes = await req(app, bindings, 'GET', '/pos/cashflow', cookie)
    expect(listRes.status).toBe(200)
    const items = (
      (await listRes.json()) as {
        data: {
          items: Array<{ entrySource: string; purchaseOrderId: string | null; amountIdr: number }>
        }
      }
    ).data.items
    expect(items.find((i) => i.purchaseOrderId === po1Id)).toMatchObject({
      entrySource: 'purchase_order',
      amountIdr: 120000
    })
    expect(items.find((i) => i.purchaseOrderId === po2Id)).toBeUndefined()
  })
})

describe('Integrasi cashflow: kas shift dan ringkasan gabungan', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('memperhitungkan kas shift dari cashflow terkait dan meringkas arus kas gabungan', async () => {
    const app = createApiApp()
    const { cookie, supplierId, productId } = await setupFixture(app, bindings)
    await createAndReceivePo(app, bindings, cookie, {
      poNumber: 'PO-CF-03',
      supplierId,
      productId,
      qty: 10,
      cost: 12000
    })
    const shiftRes = await req(app, bindings, 'POST', '/pos/shifts/open', cookie, {
      openingCashIdr: 200000
    })
    const shiftId = ((await shiftRes.json()) as { data: { id: string } }).data.id
    await req(app, bindings, 'POST', '/pos/transactions', cookie, {
      shiftId,
      orderType: 'takeaway',
      paymentMethod: 'cash',
      amountPaidIdr: 50000,
      idempotencyKey: `tx-${crypto.randomUUID()}`,
      items: [{ productId, qty: 1 }]
    })
    await req(app, bindings, 'POST', '/pos/transactions', cookie, {
      shiftId,
      orderType: 'takeaway',
      paymentMethod: 'qris',
      amountPaidIdr: 60000,
      idempotencyKey: `tx-${crypto.randomUUID()}`,
      items: [{ productId, qty: 2 }]
    })
    await req(app, bindings, 'POST', '/pos/cashflow', cookie, {
      entryType: 'expense',
      category: 'operasional',
      description: 'Beli es batu dari laci kasir',
      amountIdr: 20000,
      shiftId
    })
    await req(app, bindings, 'POST', '/pos/cashflow', cookie, {
      entryType: 'other_income',
      category: 'lainnya',
      description: 'Tambah uang receh laci',
      amountIdr: 50000,
      shiftId
    })
    const openListRes = await req(app, bindings, 'GET', '/pos/shifts?status=open', cookie)
    expect(await openListRes.json()).toMatchObject({
      data: { items: [{ id: shiftId, expectedCashIdr: 260000 }] }
    })

    const closeRes = await req(app, bindings, 'POST', `/pos/shifts/${shiftId}/close`, cookie, {
      actualCashIdr: 260000
    })
    expect(await closeRes.json()).toMatchObject({
      data: { expectedCashIdr: 260000, varianceIdr: 0 }
    })

    const closedCf = await req(app, bindings, 'POST', '/pos/cashflow', cookie, {
      entryType: 'expense',
      category: 'operasional',
      description: 'Harus ditolak karena shift tutup',
      amountIdr: 10000,
      shiftId
    })
    expect(closedCf.status).toBe(409)

    const summaryRes = await req(app, bindings, 'GET', '/pos/cashflow/summary?period=today', cookie)
    expect(await summaryRes.json()).toMatchObject({
      data: {
        period: 'today',
        posSalesTotalIdr: 90000,
        posSalesCashIdr: 30000,
        posSalesNonCashIdr: 60000,
        posTxCount: 2,
        otherIncomeIdr: 50000,
        expenseIdr: 140000,
        poExpenseIdr: 120000,
        totalInflowIdr: 140000,
        totalOutflowIdr: 140000,
        netCashflowIdr: 0
      }
    })
  })
})
