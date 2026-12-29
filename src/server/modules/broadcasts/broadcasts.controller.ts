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
import { authRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import {
  broadcastContentSchema,
  broadcastIdParamSchema,
  createBroadcastSchema
} from '@/shared/broadcast-schemas'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  createBroadcast,
  getBroadcastOverview,
  sendBroadcastTest,
  stopBroadcast
} from './broadcasts.service'

export function createBroadcastsController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireAuth())
  app.use('*', requirePlatformRole('super_admin'))

  app.get('/', async (c) => jsonOk(c, await getBroadcastOverview(getBindings(c))))

  app.post(
    '/test',
    authRateLimitMiddleware(),
    zValidator('json', broadcastContentSchema, zodValidationHook),
    async (c) =>
      jsonOk(c, await sendBroadcastTest(getActorOrThrow(c), c.req.valid('json'), getBindings(c)))
  )

  app.post(
    '/',
    authRateLimitMiddleware(),
    zValidator('json', createBroadcastSchema, zodValidationHook),
    async (c) => {
      const result = await createBroadcast(
        getActorOrThrow(c),
        c.req.valid('json'),
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER) ?? c.get('requestId')
      )
      return jsonOk(c, result, 201)
    }
  )

  app.post(
    '/:broadcastId/cancel',
    zValidator('param', broadcastIdParamSchema, zodValidationHook),
    async (c) => {
      const result = await stopBroadcast(
        getActorOrThrow(c),
        c.req.valid('param').broadcastId,
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER) ?? c.get('requestId')
      )
      return jsonOk(c, result)
    }
  )

  return app
}
