import 'server-only'
import type { MiddlewareHandler } from 'hono'
import { getServerEnv } from '@/server/env'
import { APP_CONSTANTS } from '@/shared/constants'
import { buildSecurityHeaders } from '@/shared/security-headers'
import type { AppEnv } from '../types'

export function securityHeadersMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    await next()
    const env = getServerEnv()
    const entries = buildSecurityHeaders({
      isProduction: env.NODE_ENV === 'production',
      hstsMaxAge: env.SECURITY_HSTS_MAX_AGE
    })
    for (const entry of entries) {
      c.header(entry.key, entry.value)
    }
    c.header('Cache-Control', APP_CONSTANTS.NO_STORE_CACHE_CONTROL)
    c.header('X-Robots-Tag', 'noindex, nofollow')
  }
}
