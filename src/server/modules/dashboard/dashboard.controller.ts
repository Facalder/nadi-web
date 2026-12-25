import 'server-only'
import { Hono } from 'hono'
import { getActorOrThrow, getBindings, requireWorkspaceAccess } from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { getTodaySummary } from './dashboard.service'

export function createDashboardController() {
  return new Hono<AppEnv>().get('/today', requireWorkspaceAccess(), async (c) =>
    jsonOk(c, await getTodaySummary(getActorOrThrow(c), getBindings(c)))
  )
}
