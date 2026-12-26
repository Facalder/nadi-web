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

function createRequester(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  return (
    method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
    path: string,
    body?: Record<string, unknown>,
    cookie?: string
  ) =>
    app.request(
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

async function createOwnerWorkspace(app: ReturnType<typeof createApiApp>, bindings: TestBindings) {
  const req = createRequester(app, bindings)
  const email = `sec-owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await req('POST', '/auth/sign-up/email', { name: 'Pemilik Toko', email, password })
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
  const ownerCookie = extractCookies(await req('POST', '/auth/sign-in/email', { email, password }))
  const wsRes = await req(
    'POST',
    '/workspaces',
    { name: 'Toko Aman', businessType: 'culinary' },
    ownerCookie
  )
  const ws = (await wsRes.json()) as {
    data: { workspace: { id: string }; roles: Array<{ id: string; systemKey: string }> }
  }
  return { req, ownerCookie, roles: ws.data.roles }
}

async function createVerifiedModeB(
  req: ReturnType<typeof createRequester>,
  bindings: TestBindings,
  ownerCookie: string,
  params: { name: string; roleId: string; grant?: string[] }
) {
  const email = `emp-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const tempPass = 'TempPass1234!'
  const res = await req(
    'POST',
    '/members',
    {
      name: params.name,
      email,
      temporaryPassword: tempPass,
      roleId: params.roleId,
      ...(params.grant ? { extraPermissions: { grant: params.grant, revoke: [] } } : {})
    },
    ownerCookie
  )
  const member = ((await res.json()) as { data: { id: string } }).data
  await createDbClient(bindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
  const cookie = extractCookies(
    await req('POST', '/auth/sign-in/email', { email, password: tempPass })
  )
  await req(
    'POST',
    '/auth/first-password',
    { currentPassword: tempPass, newPassword: 'FinalPassword9!' },
    cookie
  )
  return { memberId: member.id, cookie }
}

describe('RBAC member & trash escalation guards', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('memblokir eskalasi via reset password, demosi/hapus target lebih tinggi, dan restore trash RBAC', async () => {
    const app = createApiApp()
    const { req, ownerCookie, roles } = await createOwnerWorkspace(app, bindings)
    const managerRole = roles.find((r) => r.systemKey === 'manager')!
    const staffRole = roles.find((r) => r.systemKey === 'staff')!
    const manager = await createVerifiedModeB(req, bindings, ownerCookie, {
      name: 'Manajer Tinggi',
      roleId: managerRole.id
    })
    const hrJunior = await createVerifiedModeB(req, bindings, ownerCookie, {
      name: 'Admin Junior',
      roleId: staffRole.id,
      grant: ['members:read', 'members:manage', 'trash:manage']
    })

    const resetRes = await req(
      'POST',
      `/members/${manager.memberId}/reset-password`,
      { temporaryPassword: 'HijackPass123!' },
      hrJunior.cookie
    )
    expect(resetRes.status).toBe(403)
    const patchRes = await req(
      'PATCH',
      `/members/${manager.memberId}`,
      { roleId: staffRole.id },
      hrJunior.cookie
    )
    expect(patchRes.status).toBe(403)
    const delMgr = await req('DELETE', `/members/${manager.memberId}`, undefined, hrJunior.cookie)
    expect(delMgr.status).toBe(403)
    const selfDeact = await req(
      'PATCH',
      `/members/${hrJunior.memberId}`,
      { isActive: false },
      hrJunior.cookie
    )
    expect(selfDeact.status).toBe(400)

    const ownerDel = await req('DELETE', `/members/${manager.memberId}`, undefined, ownerCookie)
    expect(ownerDel.status).toBe(200)
    const trashRes = await req('GET', '/trash', undefined, hrJunior.cookie)
    const trashItems = ((await trashRes.json()) as { data: { items: Array<{ id: string }> } }).data
      .items
    const restoreRes = await req(
      'POST',
      `/trash/${trashItems[0].id}/restore`,
      undefined,
      hrJunior.cookie
    )
    expect(restoreRes.status).toBe(403)
  })
})

describe('Delegation limits & POS shift ownership guards', () => {
  const bindings = getTestBindings()

  beforeAll(async () => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    resetServerEnvCache()
    await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  })

  it('menegakkan batas delegasi PO/diskon pada role dan katalog serta kepemilikan shift kasir', async () => {
    const app = createApiApp()
    const { req, ownerCookie, roles } = await createOwnerWorkspace(app, bindings)
    const managerRole = roles.find((r) => r.systemKey === 'manager')!
    const cashierRole = roles.find((r) => r.systemKey === 'cashier')!
    const manager = await createVerifiedModeB(req, bindings, ownerCookie, {
      name: 'Manajer Operasional',
      roleId: managerRole.id,
      grant: ['roles:manage']
    })

    const selfRole = await req(
      'PATCH',
      `/roles/${managerRole.id}`,
      { maxPoAmountIdr: 999999999 },
      manager.cookie
    )
    expect(selfRole.status).toBe(403)
    const overRole = await req(
      'POST',
      '/roles',
      { name: 'Role Melampaui', permissions: ['workspace:read'], maxPoAmountIdr: 999999999 },
      manager.cookie
    )
    expect(overRole.status).toBe(403)
    const overPromo = await req(
      'POST',
      '/catalog/promos',
      {
        code: 'OVERLIMIT',
        name: 'Promo Terlalu Besar',
        promoType: 'percentage',
        discountValue: 80,
        startsAt: new Date().toISOString(),
        endsAt: new Date(Date.now() + 86_400_000).toISOString()
      },
      manager.cookie
    )
    expect(overPromo.status).toBe(403)

    const cashierA = await createVerifiedModeB(req, bindings, ownerCookie, {
      name: 'Kasir A',
      roleId: cashierRole.id
    })
    const cashierB = await createVerifiedModeB(req, bindings, ownerCookie, {
      name: 'Kasir B',
      roleId: cashierRole.id
    })
    const shiftRes = await req(
      'POST',
      '/pos/shifts/open',
      { openingCashIdr: 100000 },
      cashierA.cookie
    )
    const shiftId = ((await shiftRes.json()) as { data: { id: string } }).data.id
    const closeB = await req(
      'POST',
      `/pos/shifts/${shiftId}/close`,
      { actualCashIdr: 100000 },
      cashierB.cookie
    )
    expect(closeB.status).toBe(403)
    const closeMgr = await req(
      'POST',
      `/pos/shifts/${shiftId}/close`,
      { actualCashIdr: 100000 },
      manager.cookie
    )
    expect(closeMgr.status).toBe(200)
  })
})
