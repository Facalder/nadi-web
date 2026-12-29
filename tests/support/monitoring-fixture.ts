import { applyD1Migrations } from 'cloudflare:test'
import { eq } from 'drizzle-orm'
import { createApiApp } from '@/server/api/app'
import { createDbClient } from '@/server/db/client'
import { platformIncidents, platformWatchRuns, systemErrorEvents, user } from '@/server/db/schema'
import { resetServerEnvCache } from '@/server/env'
import { clearTestEmailOutbox, getTestEmailOutbox } from '@/server/mail/resend'
import { getPlatformTestBindings, platformJsonReq, setupPlatformActors } from './platform-fixture'

export async function createMonitoringFixture() {
  process.env.APP_NAME = 'nadi-web'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  resetServerEnvCache()
  const bindings = getPlatformTestBindings()
  const app = createApiApp()
  const db = createDbClient(bindings.DB)
  await applyD1Migrations(bindings.DB, bindings.TEST_MIGRATIONS)
  const actors = await setupPlatformActors(app, bindings)
  const [admin] = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(eq(user.role, 'super_admin'))

  return {
    bindings,
    db,
    actors,
    adminId: admin!.id,
    adminInbox: () => getTestEmailOutbox().filter((message) => message.to === admin!.email),
    async api<T>(
      method: 'GET' | 'POST',
      path: string,
      body?: Record<string, unknown>,
      cookie = actors.adminCookie
    ) {
      const response = await platformJsonReq(app, bindings, method, path, body, cookie)
      const json = (await response.json()) as { data: T; error?: { code: string } }
      return { status: response.status, data: json.data, code: json.error?.code }
    },
    async recordServerErrors(count: number, occurredAt: Date) {
      await db.insert(systemErrorEvents).values({
        source: 'server_api',
        code: 'INTERNAL_ERROR',
        routePattern: '/api/v1/pos',
        occurrenceCount: count,
        occurredAt
      })
    },
    async reset() {
      await db.delete(platformIncidents)
      await db.delete(platformWatchRuns)
      await db.delete(systemErrorEvents)
      clearTestEmailOutbox()
    }
  }
}

export type MonitoringFixture = Awaited<ReturnType<typeof createMonitoringFixture>>
