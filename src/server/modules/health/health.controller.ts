import 'server-only'
import { Hono } from 'hono'
import { withTimeout } from '@/server/api/async-handler'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { getServerEnv } from '@/server/env'
import { checkSystemHealth } from './health.service'

export function createHealthController() {
  return new Hono<AppEnv>().get('/', async (c) => {
    const env = getServerEnv()
    const bindings = c.get('bindings') ?? c.env ?? {}
    const result = await withTimeout(
      checkSystemHealth({ bindings }),
      env.HEALTH_CACHE_PROBE_TTL_MS,
      'Health check'
    )
    return jsonOk(c, result, result.status === 'ok' ? 200 : 503)
  })
}
