import 'server-only'
import type { MiddlewareHandler } from 'hono'
import { getLogger } from '@/server/logging/logger'
import type { AppEnv } from '../types'

export function requestLoggerMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const start = Date.now()
    await next()
    const durationMs = Date.now() - start
    const timings = c.get('timings')
    const authOverhead = (timings?.sessionMs ?? 0) + (timings?.rbacMs ?? 0)
    const logger = getLogger()
    logger.info({
      requestId: c.get('requestId'),
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs,
      ...(timings
        ? {
            sessionMs: timings.sessionMs ?? 0,
            rbacMs: timings.rbacMs ?? 0,
            handlerMs: Math.max(0, durationMs - authOverhead)
          }
        : {})
    })
  }
}
