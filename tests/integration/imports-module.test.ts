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
  method: 'GET' | 'POST' | 'DELETE',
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

async function uploadCsv(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings,
  cookie: string,
  importType: string,
  filename: string,
  content: string,
  isSynthetic = 'true'
) {
  const form = new FormData()
  form.append('importType', importType)
  form.append('isSynthetic', isSynthetic)
  form.append('file', new File([content], filename, { type: 'text/csv' }))
  return app.request(
    'http://localhost:3000/api/v1/imports/upload',
    {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        cookie
      },
      body: form
    },
    bindings
  )
}

async function setupImportOwner(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Impor',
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
    { name: 'Toko Impor', businessType: 'culinary' },
    ownerCookie
  )
  const workspaceId = ((await wsRes.json()) as { data: { workspace: { id: string } } }).data
    .workspace.id
  return { ownerCookie, workspaceId }
}

describe('Modul imports (R2 upload, validasi magic-bytes, commit produk & transaksi)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('mengunggah CSV produk & transaksi sintetis ke R2, commit ke D1/rollup, dan download aman', async () => {
    const app = createApiApp()
    const { ownerCookie, workspaceId } = await setupImportOwner(app, bindings)

    const tplRes = await jsonReq(
      app,
      bindings,
      'GET',
      '/imports/template?importType=products',
      undefined,
      ownerCookie
    )
    expect(tplRes.status).toBe(200)
    expect(tplRes.headers.get('x-content-type-options')).toBe('nosniff')

    const prodUpload = await uploadCsv(
      app,
      bindings,
      ownerCookie,
      'products',
      'produk.csv',
      'sku,nama,harga_jual,hpp,stok\nKOPI-1,Kopi Susu,22000,9000,50\n'
    )
    expect(prodUpload.status).toBe(201)
    const prodImport = (
      (await prodUpload.json()) as { data: { id: string; status: string; isSynthetic: boolean } }
    ).data
    expect(prodImport.status).toBe('validated')
    expect(prodImport.isSynthetic).toBe(true)

    const dlRes = await jsonReq(
      app,
      bindings,
      'GET',
      `/imports/${prodImport.id}/download`,
      undefined,
      ownerCookie
    )
    expect(dlRes.status).toBe(200)
    expect(dlRes.headers.get('content-disposition')).toContain('attachment;')
    expect(dlRes.headers.get('x-content-type-options')).toBe('nosniff')

    const commitProd = await jsonReq(
      app,
      bindings,
      'POST',
      `/imports/${prodImport.id}/commit`,
      undefined,
      ownerCookie
    )
    expect(commitProd.status).toBe(200)

    const db = createDbClient(bindings.DB)
    const prodRows = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.workspaceId, workspaceId))
    expect(prodRows).toHaveLength(1)

    const txUpload = await uploadCsv(
      app,
      bindings,
      ownerCookie,
      'transactions',
      'tx.csv',
      'tanggal,no_struk,produk,qty,harga_satuan,metode_bayar\n2026-12-22,IMP-1,KOPI-1,3,22000,qris\n'
    )
    expect(txUpload.status).toBe(201)
    const txImportId = ((await txUpload.json()) as { data: { id: string } }).data.id
    expect(
      (
        await jsonReq(
          app,
          bindings,
          'POST',
          `/imports/${txImportId}/commit`,
          undefined,
          ownerCookie
        )
      ).status
    ).toBe(200)

    const rollups = await db
      .select({ unitsSold: dailySalesRollups.unitsSold })
      .from(dailySalesRollups)
      .where(eq(dailySalesRollups.workspaceId, workspaceId))
    expect(rollups[0]?.unitsSold).toBe(3)
  })
})
