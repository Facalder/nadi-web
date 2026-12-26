import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { aiActionProposals, aiAgentRuns, cashflowEntries, user } from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'

type Bindings = { DB: D1Database; TEST_MIGRATIONS: D1Migration[]; [key: string]: unknown }

const bindings: Bindings = {
  ...(cfEnv as unknown as Bindings),
  NODE_ENV: 'test',
  APP_NAME: 'nadi-web',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  CACHE_DRIVER: 'cloudflare-kv',
  BETTER_AUTH_SECRET: 'test-better-auth-secret-minimum-32-chars',
  BETTER_AUTH_URL: 'http://localhost:3000',
  RESEND_API_KEY: '',
  AUTH_RATE_LIMIT_PER_MIN: '50'
}

const app = createApiApp()

function post(path: string, body: unknown, cookie = '', target: Bindings = bindings) {
  return app.request(
    `http://localhost:3000/api/v1${path}`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'http://localhost:3000',
        'sec-fetch-site': 'same-origin',
        cookie
      },
      body: JSON.stringify(body)
    },
    target
  )
}

const cookiesOf = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((raw) => raw.split(';')[0])
    .join('; ')

function failingAfterBatch(mode: 'lost-reply' | 'failed-reread'): Bindings {
  let committed = false
  const real = bindings.DB
  const fail = () => {
    throw new Error('D1_ERROR: connection lost')
  }
  const DB = new Proxy(real, {
    get(target, key) {
      if (key === 'batch') {
        return async (statements: D1PreparedStatement[]) => {
          const result = await target.batch(statements)
          if (!committed) {
            committed = true
            if (mode === 'lost-reply') fail()
          }
          return result
        }
      }
      if (key === 'prepare') {
        return (query: string) => {
          if (committed && mode === 'failed-reread') fail()
          return target.prepare(query)
        }
      }
      const value = Reflect.get(target, key) as unknown
      return typeof value === 'function' ? value.bind(target) : value
    }
  })
  return { ...bindings, DB }
}

async function setupOwner() {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await post('/auth/sign-up/email', { name: 'Pemilik Uji', email, password })
  const db = createDbClient(bindings.DB)
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, email))
  const signIn = await post('/auth/sign-in/email', { email, password })
  const cookie = cookiesOf(signIn)
  const created = await post('/workspaces', { name: 'Toko Uji', businessType: 'culinary' }, cookie)
  const { data } = (await created.json()) as { data: { workspace: { id: string } } }
  return { db, cookie, workspaceId: data.workspace.id }
}

async function seedProposal(db: ReturnType<typeof createDbClient>, workspaceId: string) {
  const runId = crypto.randomUUID()
  const id = crypto.randomUUID()
  const now = new Date()
  await db.insert(aiAgentRuns).values({
    id: runId,
    workspaceId,
    triggerType: 'manual',
    status: 'completed',
    startedAt: now,
    createdAt: now
  })
  await db.insert(aiActionProposals).values({
    id,
    workspaceId,
    runId,
    riskTier: 2,
    actionType: 'cashflow_create',
    status: 'pending_approval',
    dedupeKey: `test:${id}`,
    title: 'Catat beli es batu',
    rationaleSummary: 'Uji',
    maskedEvidenceRefsJson: '[]',
    estimatedImpactIdr: 0,
    proposedPayloadJson: JSON.stringify({
      entries: [{ description: 'Es batu', amountIdr: 15_000 }]
    }),
    createdAt: now,
    updatedAt: now
  })
  return id
}

describe('proposal decision recovery', () => {
  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it.each(['lost-reply', 'failed-reread'] as const)(
    'answers success once when the database fails after commit (%s)',
    async (mode) => {
      const { db, cookie, workspaceId } = await setupOwner()
      const id = await seedProposal(db, workspaceId)
      const path = `/hitl/proposals/${id}/decide`

      const first = await post(path, { decision: 'approve' }, cookie, failingAfterBatch(mode))
      expect(first.status).toBe(200)
      const second = await post(path, { decision: 'approve' }, cookie)
      expect(second.status).toBe(200)

      const entries = await db
        .select()
        .from(cashflowEntries)
        .where(eq(cashflowEntries.workspaceId, workspaceId))
      expect(entries).toHaveLength(1)
    }
  )
})
