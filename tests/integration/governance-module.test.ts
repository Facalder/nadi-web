import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { aiActionProposals, aiAgentRuns, user } from '@/server/db/schema'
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

async function setupOwnerAndManager(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const ownerEmail = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const ownerPassword = 'OwnerPassword123!'
  await jsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Governance',
    email: ownerEmail,
    password: ownerPassword
  })
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, ownerEmail))
  const signInRes = await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
    email: ownerEmail,
    password: ownerPassword
  })
  const ownerCookie = extractCookies(signInRes)
  const wsRes = await jsonReq(
    app,
    bindings,
    'POST',
    '/workspaces',
    { name: 'Toko Governance', businessType: 'coffee_shop' },
    ownerCookie
  )
  const wsBody = (await wsRes.json()) as {
    data: { workspace: { id: string }; roles: Array<{ id: string; systemKey: string }> }
  }
  const managerRole = wsBody.data.roles.find((r) => r.systemKey === 'manager')!
  const mgrEmail = `mgr-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  await jsonReq(
    app,
    bindings,
    'POST',
    '/members',
    {
      name: 'Manajer',
      email: mgrEmail,
      temporaryPassword: 'MgrTempPassword1!',
      roleId: managerRole.id
    },
    ownerCookie
  )
  const mgrSignIn = await jsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
    email: mgrEmail,
    password: 'MgrTempPassword1!'
  })
  const mgrCookie = extractCookies(mgrSignIn)
  await jsonReq(
    app,
    bindings,
    'POST',
    '/auth/first-password',
    { currentPassword: 'MgrTempPassword1!', newPassword: 'MgrPasswordStrong1!' },
    mgrCookie
  )
  return { ownerCookie, mgrCookie, workspaceId: wsBody.data.workspace.id }
}

async function createPolicyProposal(
  db: ReturnType<typeof createDbClient>,
  workspaceId: string,
  runId: string,
  status: 'draft' | 'pending_approval' | 'executed',
  now: Date
) {
  return {
    id: crypto.randomUUID(),
    workspaceId,
    runId,
    riskTier: status === 'draft' ? 1 : 2,
    actionType: status === 'draft' ? ('po_draft' as const) : ('promo_activate' as const),
    status,
    dedupeKey: `${status}-${crypto.randomUUID().slice(0, 6)}`,
    title: `Proposal ${status}`,
    rationaleSummary: 'Uji kill switch',
    maskedEvidenceRefsJson: '[]',
    proposedPayloadJson: '{}',
    createdAt: now,
    updatedAt: now
  }
}

async function seedProposals(bindings: TestBindings, workspaceId: string) {
  const db = createDbClient(bindings.DB)
  const runId = crypto.randomUUID()
  const now = new Date()
  await db.batch([
    db.insert(aiAgentRuns).values({
      id: runId,
      workspaceId,
      triggerType: 'proactive_scan',
      status: 'completed',
      startedAt: now,
      createdAt: now
    }),
    db
      .insert(aiActionProposals)
      .values([
        await createPolicyProposal(db, workspaceId, runId, 'draft', now),
        await createPolicyProposal(db, workspaceId, runId, 'pending_approval', now),
        await createPolicyProposal(db, workspaceId, runId, 'executed', now)
      ])
  ])
}

describe('Modul governance (policy, kill switch, audit logs)', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('mengelola AI policy dengan batas delegasi dan RBAC', async () => {
    const app = createApiApp()
    const { ownerCookie, mgrCookie } = await setupOwnerAndManager(app, bindings)

    expect(
      (await jsonReq(app, bindings, 'GET', '/governance/policy', undefined, mgrCookie)).status
    ).toBe(200)
    expect(
      (
        await jsonReq(
          app,
          bindings,
          'PATCH',
          '/governance/policy',
          { scanIntervalHours: 6 },
          mgrCookie
        )
      ).status
    ).toBe(403)

    const badPolicy = await jsonReq(
      app,
      bindings,
      'PATCH',
      '/governance/policy',
      { maxPoAmountIdr: 1000000, managerMaxPoAmountIdr: 2000000 },
      ownerCookie
    )
    expect(badPolicy.status).toBe(400)

    const updatedPolicy = await jsonReq(
      app,
      bindings,
      'PATCH',
      '/governance/policy',
      { scanIntervalHours: 6, maxPoAmountIdr: 6000000, managerMaxPoAmountIdr: 1500000 },
      ownerCookie
    )
    expect(updatedPolicy.status).toBe(200)
    const policyBody = (await updatedPolicy.json()) as {
      data: { scanIntervalHours: number; maxPoAmountIdr: number }
    }
    expect(policyBody.data.scanIntervalHours).toBe(6)
    expect(policyBody.data.maxPoAmountIdr).toBe(6000000)
  })

  it('membekukan proposal via Kill Switch dan mem-paginate audit logs', async () => {
    const app = createApiApp()
    const { ownerCookie, mgrCookie, workspaceId } = await setupOwnerAndManager(app, bindings)
    await seedProposals(bindings, workspaceId)

    const ksRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/governance/kill-switch',
      { reason: 'Hentikan sementara saat audit stok' },
      ownerCookie
    )
    expect(ksRes.status).toBe(200)
    const ksBody = (await ksRes.json()) as {
      data: { killSwitchActive: boolean; haltedProposalsCount: number }
    }
    expect(ksBody.data.killSwitchActive).toBe(true)
    expect(ksBody.data.haltedProposalsCount).toBe(2)

    const resumeRes = await jsonReq(
      app,
      bindings,
      'POST',
      '/governance/kill-switch/resume',
      { note: 'Audit stok selesai' },
      ownerCookie
    )
    expect(resumeRes.status).toBe(200)
    expect(
      ((await resumeRes.json()) as { data: { killSwitchActive: boolean } }).data.killSwitchActive
    ).toBe(false)

    const auditPage1 = await jsonReq(
      app,
      bindings,
      'GET',
      '/governance/audit-logs?limit=1&eventCategory=governance',
      undefined,
      mgrCookie
    )
    expect(auditPage1.status).toBe(200)
    const page1Body = (await auditPage1.json()) as {
      data: { items: Array<{ id: string }>; hasMore: boolean; nextCursor: string | null }
    }
    expect(page1Body.data.items).toHaveLength(1)
    expect(page1Body.data.hasMore).toBe(true)
    expect(page1Body.data.nextCursor).not.toBeNull()

    const auditPage2 = await jsonReq(
      app,
      bindings,
      'GET',
      `/governance/audit-logs?limit=2&cursor=${encodeURIComponent(page1Body.data.nextCursor!)}`,
      undefined,
      mgrCookie
    )
    expect(auditPage2.status).toBe(200)
  })
})
