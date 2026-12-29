import 'server-only'
import { Hono } from 'hono'
import { getBindings } from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { getPublicPlatformStatus } from './platform.service'

export function createPlatformController() {
  const router = new Hono<AppEnv>()

  router.get('/status', async (c) => {
    const data = await getPublicPlatformStatus(getBindings(c))
    return jsonOk(c, data)
  })

  return router
}
