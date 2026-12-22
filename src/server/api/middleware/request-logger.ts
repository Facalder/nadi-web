import 'server-only'
import type { MiddlewareHandler } from 'hono'
import { getLogger } from '@/server/logging/logger'
import type { AppEnv } from '../types'

export function requestLoggerMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const start = Date.now()
    await next()
    const durationMs = Date.now() - start
    const logger = getLogger()
    logger.info({
      requestId: c.get('requestId'),
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs
    })
  }
}
