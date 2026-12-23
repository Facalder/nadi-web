import 'server-only'
import type { MiddlewareHandler } from 'hono'
import { ForbiddenError } from '@/server/api/errors'
import { getServerEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'
import type { AppEnv } from '../types'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function resolveAllowedOrigins(bindings: Record<string, unknown> | undefined): Set<string> {
  const allowed = new Set([new URL(getPublicEnv().NEXT_PUBLIC_APP_URL).origin])
  try {
    const authUrl = getServerEnv(bindings).BETTER_AUTH_URL.trim()
    if (authUrl) {
      allowed.add(new URL(authUrl).origin)
    }
  } catch {
    return allowed
  }
  return allowed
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
