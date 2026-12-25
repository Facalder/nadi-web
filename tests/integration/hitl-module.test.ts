import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { user } from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import { runWorkspaceScanCore } from '@/server/modules/hitl/hitl-scanner'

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

async function setupHitlWorkspace(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik HITL',
    email,
    password
  })
  const db = createDbClient(bindings.DB)
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, email))
  const ownerCookie = extractCookies(
    await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', { email, password })
  )
  const wsRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/workspaces',
    { name: 'Kedai Cerdas', businessType: 'coffee_shop' },
    ownerCookie
  )
  const workspaceId = ((await wsRes.json()) as { data: { workspace: { id: string } } }).data
    .workspace.id
  const prodRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/catalog/products',
    { name: 'Es Kopi Aren', sellPriceIdr: 18000, costPriceIdr: 9000, stockQty: 20 },
    ownerCookie
  )
  const productId = ((await prodRes.json()) as { data: { id: string } }).data.id
  return { ownerCookie, workspaceId, productId }
}

async function verifyLifecycleFlow(bindings: TestBindings) {
  const app = createApiApp()
  const { ownerCookie, workspaceId, productId } = await setupHitlWorkspace(app, bindings)
  const db = createDbClient(bindings.DB)

  const scan = await runWorkspaceScanCore(
    db,
    bindings as never,
    { workspaceId, triggerType: 'manual', triggeredBy: null, actorRole: 'owner', force: true },
    {
      generateLlm: async () => ({
        modelId: 'mock-gpt',
        usage: { inputTokens: 100, outputTokens: 50, totalTokens: 150 },
        text: JSON.stringify({
          insights: [
            {
              insightType: 'business_health_pulse',
              healthStatus: 'attention',
              severity: 'warning',
              title: 'Margin Kopi Bisa Dioptimalkan',
              summaryText: 'Penjualan stabil, cek harga.',
              metrics: { marginPct: 50 },
              productId
            }
          ],
          proposals: [
            {
              riskTier: 1,
              actionType: 'customer_followup_draft',
              dedupeKey: 'followup:vip',
              title: 'Follow Up Pelanggan',
              rationaleSummary: 'Pelanggan lama tidak aktif',
              proposedPayload: { messageTemplate: 'Halo Kak, ada promo minggu ini!' }
            },
            {
              riskTier: 2,
              actionType: 'price_change_apply',
              dedupeKey: `price:${productId}`,
              title: 'Naikkan Harga Es Kopi Aren',
              rationaleSummary: 'Biaya bahan naik',
              proposedPayload: { productId, newSellPriceIdr: 22000 },
              targetEntityType: 'product',
              targetEntityId: productId,
              expectedTargetVersion: 1
            }
          ]
        })
      })
    }
  )

  expect(scan.run.status).toBe('completed')
  expect(scan.insightsCreated).toBe(1)
  expect(scan.proposalsCreated).toBe(2)
  expect(scan.approvalsCreated).toBe(1)

  const listPropRes = await jsonReq(app, bindings, 'GET', '/hitl/proposals', undefined, ownerCookie)
  const proposals = (
    (await listPropRes.json()) as { data: { items: Array<{ id: string; riskTier: number }> } }
  ).data.items
  const tier1 = proposals.find((p) => p.riskTier === 1)!
  const tier2 = proposals.find((p) => p.riskTier === 2)!

  const promoteRes = await jsonReq(
    app,
    bindings,
    'POST',
    `/hitl/proposals/${tier1.id}/promote`,
    {},
    ownerCookie
  )
  expect(promoteRes.status).toBe(200)

  const approveRes = await jsonReq(
    app,
    bindings,
    'POST',
    `/hitl/proposals/${tier2.id}/decide`,
    { decision: 'approve', idempotencyKey: 'exec-1' },
    ownerCookie
  )
  expect(approveRes.status).toBe(200)
  expect(((await approveRes.json()) as { data: { status: string } }).data.status).toBe('executed')

  const prodAfterRes = await jsonReq(
    app,
    bindings,
    'GET',
    `/catalog/products/${productId}`,
    undefined,
    ownerCookie
  )
  const prodAfter = (
    (await prodAfterRes.json()) as { data: { sellPriceIdr: number; catalogVersion: number } }
  ).data
  expect(prodAfter.sellPriceIdr).toBe(22000)
  expect(prodAfter.catalogVersion).toBe(2)
}

describe('Modul HITL lifecycle', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menjalankan scan teranonimisasi, promote Tier 1, dan eksekusi atomik Tier 2', async () => {
    await verifyLifecycleFlow(bindings)
  })
})
