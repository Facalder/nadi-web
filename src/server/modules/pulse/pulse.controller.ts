import 'server-only'
import { Hono } from 'hono'
import { getActorOrThrow, getBindings, requireAuth } from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { getActorAppPulse } from './pulse.service'

export function createPulseController() {
  const router = new Hono<AppEnv>()

  router.use('*', requireAuth())

  router.get('/', async (c) => {
    const data = await getActorAppPulse(getActorOrThrow(c), getBindings(c))
    return jsonOk(c, data)
  })

  return router
}
