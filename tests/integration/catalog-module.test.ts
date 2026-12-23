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

async function setupOwnerWorkspace(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Katalog',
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
    { name: 'Kedai Katalog', businessType: 'coffee_shop' },
    ownerCookie
  )
  const wsBody = (await wsRes.json()) as {
    data: { roles: Array<{ id: string; systemKey: string }> }
  }
  return { ownerCookie, systemRoles: wsBody.data.roles }
}

describe('Modul catalog (produk, resep, starter seed, dan stok)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('membuat bahan baku, produk resep, seed starter, dan menjaga catalogVersion saat stock-adjust', async () => {
    const app = createApiApp()
    const { ownerCookie } = await setupOwnerWorkspace(app, bindings)

    const seedRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/products/seed-starter',
      { excludeSkus: ['BHN-BIJI'] },
      ownerCookie
    )
    expect(seedRes.status).toBe(201)
    expect(await seedRes.json()).toMatchObject({ data: { insertedCount: 4, skippedCount: 1 } })
    const seedRestRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/products/seed-starter',
      undefined,
      ownerCookie
    )
    expect(seedRestRes.status).toBe(201)
    expect(await seedRestRes.json()).toMatchObject({ data: { insertedCount: 1, skippedCount: 4 } })

    const rawRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/products',
      {
        sku: 'SUSU-UHT',
        name: 'Susu UHT Full Cream',
        itemType: 'raw_material',
        unit: 'ml',
        sellPriceIdr: 0,
        costPriceIdr: 20,
        stockQty: 1000
      },
      ownerCookie
    )
    expect(rawRes.status).toBe(201)
    const rawId = ((await rawRes.json()) as { data: { id: string } }).data.id

    const menuRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/products',
      {
        sku: 'LATTE-SP',
        name: 'Caffe Latte Spesial',
        requiresKitchen: true,
        sellPriceIdr: 26000,
        costPriceIdr: 10000,
        stockQty: 20,
        ingredients: [{ ingredientId: rawId, qtyRequired: 150 }]
      },
      ownerCookie
    )
    expect(menuRes.status).toBe(201)
    const menu = (
      (await menuRes.json()) as {
        data: { id: string; catalogVersion: number; ingredients: Array<{ qtyRequired: number }> }
      }
    ).data
    expect(menu.catalogVersion).toBe(1)
    expect(menu.ingredients).toHaveLength(1)

    const stockRes = await jsonReq(
      app,
      bindings,
      'POST',
      `/catalog/products/${menu.id}/stock-adjust`,
      { qtyDelta: 5 },
      ownerCookie
    )
    expect(stockRes.status).toBe(200)
    expect(await stockRes.json()).toMatchObject({ data: { stockQty: 25, catalogVersion: 1 } })

    const patchRes = await jsonReq(
      app,
      bindings,
      'PATCH',
      `/catalog/products/${menu.id}`,
      { sellPriceIdr: 28000 },
      ownerCookie
    )
    expect(patchRes.status).toBe(200)
    expect(await patchRes.json()).toMatchObject({ data: { catalogVersion: 2 } })
  })
})

describe('Modul catalog (supplier, promo, dan purchase order receive)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menjalankan siklus PO draft -> issued -> received dan menambah stok produk', async () => {
    const app = createApiApp()
    const { ownerCookie } = await setupOwnerWorkspace(app, bindings)

    const supRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/suppliers',
      { name: 'PT Roastery Nusantara', leadTimeDays: 3 },
      ownerCookie
    )
    expect(supRes.status).toBe(201)
    const supplierId = ((await supRes.json()) as { data: { id: string } }).data.id

    const prodRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/products',
      {
        name: 'Gula Aren Cair',
        itemType: 'raw_material',
        unit: 'ml',
        sellPriceIdr: 0,
        stockQty: 100
      },
      ownerCookie
    )
    const prodId = ((await prodRes.json()) as { data: { id: string } }).data.id

    const promoRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/promos',
      {
        code: 'HEMAT10',
        name: 'Diskon 10%',
        promoType: 'percentage',
        discountValue: 10,
        startsAt: '2026-12-20T00:00:00.000Z',
        endsAt: '2026-12-31T23:59:59.000Z',
        items: [{ productId: prodId, requiredQty: 1 }]
      },
      ownerCookie
    )
    expect(promoRes.status).toBe(201)

    const poRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/catalog/purchase-orders',
      {
        supplierId,
        items: [{ productId: prodId, qtyOrdered: 500, unitCostIdr: 50 }]
      },
      ownerCookie
    )
    expect(poRes.status).toBe(201)
    const poId = ((await poRes.json()) as { data: { id: string } }).data.id
    const issueRes = await jsonReq(
      app,
      bindings,
      'POST',
      `/catalog/purchase-orders/${poId}/issue`,
      undefined,
      ownerCookie
    )
    expect(issueRes.status).toBe(200)
    const receiveRes = await jsonReq(
      app,
      bindings,
      'POST',
      `/catalog/purchase-orders/${poId}/receive`,
      undefined,
      ownerCookie
    )
    expect(receiveRes.status).toBe(200)

    const prodAfter = (
      (await (
        await jsonReq(app, bindings, 'GET', `/catalog/products/${prodId}`, undefined, ownerCookie)
      ).json()) as { data: { stockQty: number } }
    ).data
    expect(prodAfter.stockQty).toBe(600)
  })
})
