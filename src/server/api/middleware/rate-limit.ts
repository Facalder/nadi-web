import 'server-only'
import type { MiddlewareHandler } from 'hono'
import { rateLimiter } from 'hono-rate-limiter'
import { RateLimitError } from '@/server/api/errors'
import { getServerEnv } from '@/server/env'
import { extractClientIp } from '@/server/rate-limit'
import type { AppEnv } from '../types'

export function apiRateLimitMiddleware(maxRequestsPerMin?: number): MiddlewareHandler<AppEnv> {
  let inner: MiddlewareHandler<AppEnv> | null = null

  return async (c, next) => {
    if (!inner) {
      const env = getServerEnv()
      const limit = maxRequestsPerMin ?? env.API_RATE_LIMIT_PER_MIN
      inner = rateLimiter<AppEnv>({
        windowMs: env.RATE_LIMIT_WINDOW_SECONDS * 1000,
        limit,
        standardHeaders: env.RATE_LIMIT_STANDARD_HEADERS,
        keyGenerator: (ctx) => `${ctx.req.path}:${extractClientIp(ctx, env.TRUST_PROXY_HEADERS)}`,
        handler: () => {
          throw new RateLimitError()
        }
      })
    }
    return inner(c, next)
  }
}
