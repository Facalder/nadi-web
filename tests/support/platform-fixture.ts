import type { D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { user } from '@/server/db/schema'

export type PlatformTestBindings = {
  DB: D1Database
  CACHE_KV: KVNamespace
  R2_BUCKET: R2Bucket
  TEST_MIGRATIONS: D1Migration[]
  [key: string]: unknown
}

export const DEFAULT_PLATFORM_CONTROLS = {
  maintenanceMode: 'normal',
  maintenanceMessage: null,
  maintenanceEstimatedEndAt: null,
  maintenanceScheduledStartAt: null,
  maintenanceScheduledMode: null,
  announcementEnabled: false,
  announcementMessage: null,
  announcementTone: 'info',
  announcementExpiresAt: null,
  registrationEnabled: true,
  aiGlobalPaused: false,
  aiGlobalPauseReason: null,
  supportWhatsapp: null,
  supportEmail: null
}

export function getPlatformTestBindings(): PlatformTestBindings {
  return {
    ...(cfEnv as unknown as PlatformTestBindings),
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

export function platformJsonReq(
  app: ReturnType<typeof createApiApp>,
  bindings: PlatformTestBindings,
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

export async function setupPlatformActors(
  app: ReturnType<typeof createApiApp>,
  bindings: PlatformTestBindings
) {
  const db = createDbClient(bindings.DB)
  const adminEmail = `ctrl-admin-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const ownerEmail = `ctrl-owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'StrongPassword123!'

  await platformJsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Admin Kontrol',
    email: adminEmail,
    password
  })
  await db
    .update(user)
    .set({ emailVerified: true, role: 'super_admin' })
    .where(eq(user.email, adminEmail))
  const adminCookie = extractCookies(
    await platformJsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
      email: adminEmail,
      password
    })
  )

  await platformJsonReq(app, bindings, 'POST', '/auth/sign-up/email', {
    name: 'Pemilik Kontrol',
    email: ownerEmail,
    password
  })
  await db.update(user).set({ emailVerified: true }).where(eq(user.email, ownerEmail))
  const ownerCookie = extractCookies(
    await platformJsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
      email: ownerEmail,
      password
    })
  )

  const wsRes = await platformJsonReq(
    app,
    bindings,
    'POST',
    '/workspaces',
    { name: 'Kopi Kontrol', businessType: 'coffee_shop' },
    ownerCookie
  )
  const workspaceId = ((await wsRes.json()) as { data: { workspace: { id: string } } }).data
    .workspace.id

  return { adminCookie, ownerCookie, workspaceId, password }
}

export function platformJsonReqWithIp(
  app: ReturnType<typeof createApiApp>,
  bindings: PlatformTestBindings,
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  body: Record<string, unknown> | undefined,
  ip: string,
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
        'cf-connecting-ip': ip,
        ...(cookie ? { cookie } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    },
    bindings
  )
}

export async function createStaffWithSession(
  app: ReturnType<typeof createApiApp>,
  bindings: PlatformTestBindings,
  ownerCookie: string,
  roleInput: {
    name: string
    permissions: string[]
    maxPoAmountIdr?: number | null
    maxDiscountPercent?: number | null
  }
) {
  const roleRes = await platformJsonReq(app, bindings, 'POST', '/roles', roleInput, ownerCookie)
  const roleId = ((await roleRes.json()) as { data: { id: string } }).data.id
  const staffEmail = `staff-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const tempPassword = 'TempPassword123!'
  const newPassword = 'StaffPassword123!'
  const memRes = await platformJsonReq(
    app,
    bindings,
    'POST',
    '/members',
    { name: 'Staf Uji', email: staffEmail, roleId, temporaryPassword: tempPassword },
    ownerCookie
  )
  const member = ((await memRes.json()) as { data: { id: string; userId: string } }).data
  const db = createDbClient(bindings.DB)
  await db.update(user).set({ emailVerified: true }).where(eq(user.id, member.userId))
  const firstCookie = extractCookies(
    await platformJsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
      email: staffEmail,
      password: tempPassword
    })
  )
  await platformJsonReq(
    app,
    bindings,
    'POST',
    '/auth/first-password',
    { currentPassword: tempPassword, newPassword },
    firstCookie
  )
  const staffCookie = extractCookies(
    await platformJsonReq(app, bindings, 'POST', '/auth/sign-in/email', {
      email: staffEmail,
      password: newPassword
    })
  )
  return { roleId, memberId: member.id, userId: member.userId, staffCookie }
}
