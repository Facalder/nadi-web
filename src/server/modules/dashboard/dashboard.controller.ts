import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireWorkspaceAccess,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { salesInsightQuerySchema } from '@/shared/insight-filters'
import { getSalesInsights } from './dashboard-insights.service'
import { getTodaySummary } from './dashboard.service'

export function createDashboardController() {
  return new Hono<AppEnv>()
    .get('/today', requireWorkspaceAccess(), async (c) =>
      jsonOk(c, await getTodaySummary(getActorOrThrow(c), getBindings(c)))
    )
    .get(
      '/insights',
      requireWorkspacePermission('forecast:read'),
      zValidator('query', salesInsightQuerySchema, zodValidationHook),
      async (c) =>
        jsonOk(c, await getSalesInsights(getActorOrThrow(c), c.req.valid('query'), getBindings(c)))
    )
}
