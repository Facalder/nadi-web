import 'server-only'
import type { MiddlewareHandler } from 'hono'
import { ForbiddenError } from '@/server/api/errors'
import { getServerEnv, resolveAllowedOrigins as resolveServerAllowedOrigins } from '@/server/env'
import { getPublicEnv } from '@/shared/env'
import type { AppEnv } from '../types'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function resolveAllowedOrigins(bindings: Record<string, unknown> | undefined): Set<string> {
  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL
  try {
    return resolveServerAllowedOrigins(getServerEnv(bindings), appUrl)
  } catch {
    return new Set([new URL(appUrl).origin])
  }
}

export function csrfProtectionMiddleware(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (SAFE_METHODS.has(c.req.method)) {
      await next()
      return
    }

    const fetchSite = c.req.header('sec-fetch-site')
    if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
      throw new ForbiddenError('Permintaan lintas situs diblokir oleh kebijakan CSRF')
    }

    const origin = c.req.header('origin')
    if (origin) {
      const allowedOrigins = resolveAllowedOrigins(c.get('bindings'))
      if (!allowedOrigins.has(origin)) {
        throw new ForbiddenError('Origin permintaan tidak diizinkan')
      }
    }

    if (c.req.header('cookie') && !fetchSite && !origin) {
      throw new ForbiddenError('Header Origin atau Sec-Fetch-Site wajib pada mutasi berbasis sesi')
    }

    await next()
  }
}
