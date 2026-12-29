import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireAuth,
  requirePlatformRole
} from '@/server/api/middleware/auth'
import { aiRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  acknowledgeIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  markIncidentsSeenSchema,
  trendsQuerySchema
} from '@/shared/monitoring-schemas'
import { getMonitoringSystem } from './monitoring-system.service'
import { runAdminWatch } from './monitoring-watch.service'
import {
  acknowledgeIncident,
  getMonitoringOverview,
  getMonitoringTrends,
  listIncidents,
  markIncidentsSeen
} from './monitoring.service'

export function createMonitoringController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireAuth())
  app.use('*', requirePlatformRole('super_admin'))

  app.get('/overview', async (c) =>
    jsonOk(c, await getMonitoringOverview(getActorOrThrow(c), getBindings(c)))
  )

  app.get('/trends', zValidator('query', trendsQuerySchema, zodValidationHook), async (c) =>
    jsonOk(c, await getMonitoringTrends(c.req.valid('query').days, getBindings(c)))
  )

  app.get('/system', async (c) => jsonOk(c, await getMonitoringSystem(getBindings(c))))

  app.post('/run', aiRateLimitMiddleware(), async (c) =>
    jsonOk(c, await runAdminWatch(getBindings(c), { trigger: 'manual' }))
  )

  app.get(
    '/incidents',
    zValidator('query', listIncidentsQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(c, await listIncidents(getActorOrThrow(c), c.req.valid('query'), getBindings(c)))
  )

  app.post(
    '/incidents/seen',
    zValidator('json', markIncidentsSeenSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await markIncidentsSeen(getActorOrThrow(c), c.req.valid('json').ids, getBindings(c))
      )
  )

  app.post(
    '/incidents/:incidentId/acknowledge',
    zValidator('param', incidentIdParamSchema, zodValidationHook),
    zValidator('json', acknowledgeIncidentSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await acknowledgeIncident(
          getActorOrThrow(c),
          c.req.valid('param').incidentId,
          c.req.valid('json'),
          getBindings(c),
          c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER) ?? c.get('requestId')
        )
      )
  )

  return app
}
