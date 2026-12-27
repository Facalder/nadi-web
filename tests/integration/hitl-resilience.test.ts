import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { ServiceUnavailableError } from '@/server/api/errors'
import { createDbClient } from '@/server/db/client'
import { aiActionProposals, user } from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import { handleScheduledCron } from '@/server/modules/hitl/hitl-cron.service'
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

async function setupWorkspaceForResilience(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings
) {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Resilience',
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
    { name: 'Toko Tahan Uji', businessType: 'culinary' },
    ownerCookie
  )
  const workspaceId = ((await wsRes.json()) as { data: { workspace: { id: string } } }).data
    .workspace.id
  const prodRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/catalog/products',
    { name: 'Teh Tarik Botol', sellPriceIdr: 12000, costPriceIdr: 6000, stockQty: 25 },
    ownerCookie
  )
  const productId = ((await prodRes.json()) as { data: { id: string } }).data.id
  return { ownerCookie, workspaceId, productId }
}

async function verifyStaleConflictAndCron(bindings: TestBindings) {
  const app = createApiApp()
  const { ownerCookie, workspaceId, productId } = await setupWorkspaceForResilience(app, bindings)
  const db = createDbClient(bindings.DB)

  const scanRes = await jsonReq(app, bindings, 'POST', '/hitl/scan', { force: true }, ownerCookie)
  expect(scanRes.status).toBe(201)

  const runId = (
    (await (await jsonReq(app, bindings, 'GET', '/hitl/runs', undefined, ownerCookie)).json()) as {
      data: { items: Array<{ id: string }> }
    }
  ).data.items[0]!.id

  const staleId = crypto.randomUUID()
  await db.insert(aiActionProposals).values({
    id: staleId,
    workspaceId,
    runId,
    riskTier: 2,
    actionType: 'price_change_apply',
    status: 'pending_approval',
    dedupeKey: `stale:${productId}`,
    title: 'Harga Usang',
    rationaleSummary: 'Uji stale conflict',
    maskedEvidenceRefsJson: '[]',
    proposedPayloadJson: JSON.stringify({ productId, newSellPriceIdr: 15000 }),
    targetEntityType: 'product',
    targetEntityId: productId,
    expectedTargetVersion: 1,
    expiresAt: new Date(Date.now() + 86_400_000)
  })

  await jsonReq(
    app,
    bindings,
    'PATCH',
    `/catalog/products/${productId}`,
    { sellPriceIdr: 13000 },
    ownerCookie
  )

  const conflictRes = await jsonReq(
    app,
    bindings,
    'POST',
    `/hitl/proposals/${staleId}/decide`,
    { decision: 'approve' },
    ownerCookie
  )
  expect(conflictRes.status).toBe(409)
  expect(((await conflictRes.json()) as { error: { code: string } }).error.code).toBe(
    'STALE_CONFLICT'
  )
  await verifyLlmCooldownAndKillSwitch(app, bindings, ownerCookie, workspaceId, productId, runId)
}

async function verifyLlmCooldownAndKillSwitch(
  app: ReturnType<typeof createApiApp>,
  bindings: TestBindings,
  ownerCookie: string,
  workspaceId: string,
  productId: string,
  runId: string
) {
  const db = createDbClient(bindings.DB)
  const degraded = await runWorkspaceScanCore(
    db,
    bindings as never,
    {
      workspaceId,
      triggerType: 'manual',
      triggeredBy: null,
      actorRole: 'owner',
      force: true,
      throwOnBlocked: true
    },
    {
      generateLlm: async () => {
        throw new ServiceUnavailableError('Pool AI dalam cooldown')
      }
    }
  )
  expect(degraded.run.status).toBe('completed')
  expect(degraded.run.errorCode).toBe('LLM_UNAVAILABLE')

  const shiftRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/pos/shifts/open',
    { openingCashIdr: 100000 },
    ownerCookie
  )
  expect(shiftRes.status).toBe(201)
  const txRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/pos/transactions',
    { paymentMethod: 'cash', amountPaidIdr: 15000, items: [{ productId, qty: 1 }] },
    ownerCookie
  )
  expect(txRes.status).toBe(201)

  await jsonReq(
    app,
    bindings,
    'POST',
    '/governance/kill-switch',
    { reason: 'Audit darurat' },
    ownerCookie
  )
  const blockedScanRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/hitl/scan',
    { force: true },
    ownerCookie
  )
  expect(blockedScanRes.status).toBe(409)

  await db.insert(aiActionProposals).values({
    id: crypto.randomUUID(),
    workspaceId,
    runId,
    riskTier: 2,
    actionType: 'stock_adjustment_apply',
    status: 'pending_approval',
    dedupeKey: `exp:${productId}`,
    title: 'Proposal Kadaluwarsa',
    rationaleSummary: 'Uji cron',
    maskedEvidenceRefsJson: '[]',
    proposedPayloadJson: JSON.stringify({ productId, qtyDelta: 5 }),
    expiresAt: new Date(Date.now() - 60_000)
  })
  const cronResult = await handleScheduledCron('0 18 * * *', bindings as never)
  expect(cronResult.expiredProposalsCount).toBeGreaterThanOrEqual(1)
}

describe('Modul HITL resiliensi, stale conflict, dan cron', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menegakkan stale_conflict, isolasi error LLM dari POS, kill-switch, dan cron expiry', async () => {
    await verifyStaleConflictAndCron(bindings)
  })

  it('mengembalikan status running segera saat background: true dan menyelesaikan scan di latar', async () => {
    const app = createApiApp()
    const { ownerCookie } = await setupWorkspaceForResilience(app, bindings)
    const scanRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/hitl/scan',
      { force: true, background: true },
      ownerCookie
    )
    expect(scanRes.status).toBe(201)
    const scanBody = (await scanRes.json()) as { data: { run: { id: string; status: string } } }
    expect(scanBody.data.run.status).toBe('running')

    await vi.waitFor(async () => {
      const runsRes = await jsonReq(app, bindings, 'GET', '/hitl/runs', undefined, ownerCookie)
      const runsBody = (await runsRes.json()) as {
        data: { items: Array<{ id: string; status: string }> }
      }
      const match = runsBody.data.items.find((item) => item.id === scanBody.data.run.id)
      expect(match?.status).toBe('completed')
    })
  })
})
