import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env as cfEnv } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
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

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export type ApiResult<T> = {
  status: number
  data: T
  error?: { code: string; message: string }
}

export const testBindings: TestBindings = {
  ...(cfEnv as unknown as TestBindings),
  NODE_ENV: 'test',
  APP_NAME: 'nadi-web',
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  CACHE_DRIVER: 'cloudflare-kv',
  BETTER_AUTH_SECRET: 'test-better-auth-secret-minimum-32-chars',
  BETTER_AUTH_URL: 'http://localhost:3000',
  RESEND_API_KEY: '',
  AUTH_RATE_LIMIT_PER_MIN: '200'
}

export async function prepareTestDatabase(): Promise<void> {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  resetServerEnvCache()
  await applyD1Migrations(testBindings.DB, testBindings.TEST_MIGRATIONS)
}

function extractCookies(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((raw) => raw.split(';')[0])
    .join('; ')
}

export function send(method: Method, path: string, body?: unknown, cookie = ''): Promise<Response> {
  return Promise.resolve(
    createApiApp().request(
      `http://localhost:3000/api/v1${path}`,
      {
        method,
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          'sec-fetch-site': 'same-origin',
          ...(cookie ? { cookie } : {})
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) })
      },
      testBindings
    )
  )
}

export function createClient(cookie: string) {
  return async <T = Record<string, unknown>>(
    method: Method,
    path: string,
    body?: unknown
  ): Promise<ApiResult<T>> => {
    const res = await send(method, path, body, cookie)
    const json = (await res.json()) as { data: T; error?: ApiResult<T>['error'] }
    return { status: res.status, data: json.data, error: json.error }
  }
}

async function verifyEmail(email: string): Promise<void> {
  await createDbClient(testBindings.DB)
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, email))
}

export async function createStore(name = 'Kedai Uji') {
  const email = `owner-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const password = 'OwnerPassword123!'
  await send('POST', '/auth/sign-up/email', { name: 'Pemilik Uji', email, password })
  await verifyEmail(email)
  const cookie = extractCookies(await send('POST', '/auth/sign-in/email', { email, password }))
  const owner = createClient(cookie)
  const store = await owner<{
    workspace: { id: string }
    roles: Array<{ id: string; systemKey: string }>
  }>('POST', '/workspaces', { name, businessType: 'coffee_shop' })
  return {
    owner,
    cookie,
    email,
    workspaceId: store.data.workspace.id,
    roles: store.data.roles
  }
}

export async function createCashier(store: Awaited<ReturnType<typeof createStore>>) {
  const email = `kasir-${crypto.randomUUID().slice(0, 8)}@nadi.test`
  const temporaryPassword = 'TempPass1234!'
  const roleId = store.roles.find((role) => role.systemKey === 'cashier')?.id
  await store.owner('POST', '/members', { name: 'Kasir Uji', email, temporaryPassword, roleId })
  await verifyEmail(email)
  const cookie = extractCookies(
    await send('POST', '/auth/sign-in/email', { email, password: temporaryPassword })
  )
  await send(
    'POST',
    '/auth/first-password',
    { currentPassword: temporaryPassword, newPassword: 'FinalPassword9!' },
    cookie
  )
  return createClient(cookie)
}
