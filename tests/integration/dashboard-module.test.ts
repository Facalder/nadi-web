import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { formatBusinessDate } from '@/server/api/module-helpers'
import { createDbClient } from '@/server/db/client'
import {
  aiActionProposals,
  aiAgentRuns,
  dailySalesRollups,
  posTransactions,
  user,
  workspaces
} from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { getTodaySummary, startOfBusinessDay } from '@/server/modules/dashboard/dashboard.service'
import type { Permission } from '@/shared/permissions'

type TestBindings = {
  DB: D1Database
  CACHE_KV: KVNamespace
  R2_BUCKET: R2Bucket
  TEST_MIGRATIONS: D1Migration[]
  [key: string]: unknown
}
type Today = {
  businessDate: string
  revenueIdr: number | null
  transactionCount: number | null
  hasOpenShift: boolean | null
  pendingApprovalCount: number | null
}

const ORIGIN = 'http://localhost:3000'
const bindings: TestBindings = {
  ...(cfEnv as unknown as TestBindings),
  NODE_ENV: 'test',
  APP_NAME: 'nadi-web',
  NEXT_PUBLIC_APP_URL: ORIGIN,
  CACHE_DRIVER: 'cloudflare-kv',
  BETTER_AUTH_SECRET: 'test-better-auth-secret-minimum-32-chars',
  BETTER_AUTH_URL: ORIGIN,
  RESEND_API_KEY: '',
  AUTH_RATE_LIMIT_PER_MIN: '200'
}
const app = createApiApp()

function send(method: 'GET' | 'POST', path: string, cookie = '', body?: Record<string, unknown>) {
  return app.request(
    `${ORIGIN}/api/v1${path}`,
    {
      method,
      headers: {
        'content-type': 'application/json',
        origin: ORIGIN,
        'sec-fetch-site': 'same-origin',
        ...(cookie ? { cookie } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    },
    bindings
  )
}

async function readData<T>(res: Response): Promise<T> {
  return ((await res.json()) as { data: T }).data
}

async function createOwner() {
  const email = `today-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await send('POST', '/auth/sign-up/email', '', { name: 'Pemilik Hari Ini', email, password })
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
  const signIn = await send('POST', '/auth/sign-in/email', '', { email, password })
  const cookie = signIn.headers
    .getSetCookie()
    .map((raw) => raw.split(';')[0])
    .join('; ')
  const created = await readData<{ workspace: { id: string } }>(
    await send('POST', '/workspaces', cookie, { name: 'Toko Hari Ini', businessType: 'culinary' })
  )
  return { cookie, workspaceId: created.workspace.id }
}

async function createProduct(cookie: string, name: string): Promise<string> {
  const res = await send('POST', '/catalog/products', cookie, {
    name,
    sellPriceIdr: 10000,
    costPriceIdr: 4000,
    stockQty: 50
  })
  expect(res.status).toBe(201)
  return (await readData<{ id: string }>(res)).id
}

function actorFor(workspaceId: string, effectivePermissions: Permission[]): AuthActor {
  return { workspace: { workspaceId, effectivePermissions } } as unknown as AuthActor
}

function timezoneWithDifferentDateFromJakarta(): string {
  const now = new Date()
  const jakarta = formatBusinessDate(now, 'Asia/Jakarta')
  return formatBusinessDate(now, 'Pacific/Kiritimati') === jakarta
    ? 'Pacific/Pago_Pago'
    : 'Pacific/Kiritimati'
}

beforeAll(async () => {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = ORIGIN
  resetServerEnvCache()
  await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
})

describe('Ringkasan hari ini', () => {
  it('counts receipts once, follows the shift, and reverses a void on the workspace date', async () => {
    const { cookie, workspaceId } = await createOwner()
    const db = createDbClient(bindings.DB)
    const timezone = timezoneWithDifferentDateFromJakarta()
    await db.update(workspaces).set({ timezone }).where(eq(workspaces.id, workspaceId))
    const productIds = [await createProduct(cookie, 'Teh'), await createProduct(cookie, 'Kopi')]

    const before = await readData<Today>(await send('GET', '/dashboard/today', cookie))
    expect(before).toEqual({
      businessDate: formatBusinessDate(new Date(), timezone),
      revenueIdr: 0,
      transactionCount: 0,
      hasOpenShift: false,
      pendingApprovalCount: 0,
      lowStockCount: 0,
      hasBeenScanned: false,
      hasRunningScan: false
    })

    const shift = await readData<{ id: string }>(
      await send('POST', '/pos/shifts/open', cookie, { openingCashIdr: 0 })
    )
    const tx = await readData<{ id: string }>(
      await send('POST', '/pos/transactions', cookie, {
        shiftId: shift.id,
        paymentMethod: 'cash',
        amountPaidIdr: 20000,
        items: productIds.map((productId) => ({ productId, qty: 1 }))
      })
    )
    const sold = await readData<Today>(await send('GET', '/dashboard/today', cookie))
    expect(sold).toMatchObject({ revenueIdr: 20000, transactionCount: 1, hasOpenShift: true })

    const voided = await send('POST', `/pos/transactions/${tx.id}/void`, cookie, {
      reason: 'Salah input'
    })
    expect(voided.status).toBe(200)
    const after = await readData<Today>(await send('GET', '/dashboard/today', cookie))
    expect(after).toMatchObject({ revenueIdr: 0, transactionCount: 0 })
  })

  it('uses the workspace day boundary and returns null without permission', async () => {
    const { workspaceId } = await createOwner()
    const db = createDbClient(bindings.DB)
    await db
      .update(workspaces)
      .set({ timezone: 'Asia/Jayapura' })
      .where(eq(workspaces.id, workspaceId))
    const now = new Date('2026-12-24T16:30:00.250Z')
    expect(startOfBusinessDay(now, 'Asia/Jayapura').toISOString()).toBe('2026-12-24T15:00:00.000Z')

    const at = (iso: string, receiptNo: string) => ({
      workspaceId,
      receiptNo,
      paymentMethod: 'cash' as const,
      subtotalIdr: 5000,
      totalIdr: 5000,
      amountPaidIdr: 5000,
      transactedAt: new Date(iso)
    })
    await db
      .insert(posTransactions)
      .values([at('2026-12-24T14:59:59Z', 'KEMARIN'), at('2026-12-24T15:00:00Z', 'HARI-INI')])

    const sales = await getTodaySummary(actorFor(workspaceId, ['forecast:read']), bindings, now)
    expect(sales).toEqual({
      businessDate: '2026-12-25',
      revenueIdr: 0,
      transactionCount: 1,
      hasOpenShift: null,
      pendingApprovalCount: null,
      lowStockCount: null,
      hasBeenScanned: null,
      hasRunningScan: null
    })
  })
})

describe('Hitungan di atas satu halaman data', () => {
  it('counts more than one page of approvals and sums every product in the daily recap', async () => {
    const { cookie, workspaceId } = await createOwner()
    const db = createDbClient(bindings.DB)
    const runId = crypto.randomUUID()
    await db.insert(aiAgentRuns).values({
      id: runId,
      workspaceId,
      triggerType: 'manual',
      status: 'completed',
      startedAt: new Date()
    })
    const proposal = (index: number, status: 'pending_approval' | 'draft') =>
      db.insert(aiActionProposals).values({
        workspaceId,
        runId,
        riskTier: status === 'draft' ? 1 : 2,
        actionType: 'price_change_apply',
        status,
        dedupeKey: `${status}:${index}`,
        title: `Saran ${index}`,
        rationaleSummary: 'Uji hitung',
        maskedEvidenceRefsJson: '[]',
        proposedPayloadJson: '{}'
      })
    await db.batch([
      proposal(0, 'draft'),
      ...Array.from({ length: 60 }, (_, index) => proposal(index, 'pending_approval'))
    ])

    const productIds = [await createProduct(cookie, 'Roti'), await createProduct(cookie, 'Susu')]
    const today = await readData<Today>(await send('GET', '/dashboard/today', cookie))
    await db.insert(dailySalesRollups).values(
      productIds.map((productId) => ({
        workspaceId,
        businessDate: today.businessDate,
        productId,
        unitsSold: 2,
        netRevenueIdr: 7000
      }))
    )
    expect(today.pendingApprovalCount).toBe(60)
    const insights = await readData<{ daily: unknown[] }>(
      await send('GET', '/dashboard/insights?days=7', cookie)
    )
    expect(insights.daily.at(-1)).toEqual({
      date: today.businessDate,
      units: 4,
      revenueIdr: 14000
    })
  })

  it('stores forecasts for a catalog that exceeds the D1 parameter limit of one insert', async () => {
    const { cookie } = await createOwner()
    for (const name of ['Teh', 'Kopi', 'Roti']) await createProduct(cookie, name)
    const res = await send('POST', '/forecast/generate', cookie, { horizonDays: 14 })
    expect(res.status).toBe(201)
    expect((await readData<{ generatedCount: number }>(res)).generatedCount).toBe(42)
  })
})
