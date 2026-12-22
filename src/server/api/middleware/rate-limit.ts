import 'server-only'
import type { MiddlewareHandler } from 'hono'
import { rateLimiter } from 'hono-rate-limiter'
import { RateLimitError } from '@/server/api/errors'
import { getServerEnv } from '@/server/env'
import { extractClientIp } from '@/server/rate-limit'
import type { AppEnv } from '../types'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function apiRateLimitMiddleware(maxRequestsPerMin?: number): MiddlewareHandler<AppEnv> {
  let inner: MiddlewareHandler<AppEnv> | null = null

  return async (c, next) => {
    if (!inner) {
      const env = getServerEnv(c.get('bindings'))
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

export function authRateLimitMiddleware(): MiddlewareHandler<AppEnv> {
  let inner: MiddlewareHandler<AppEnv> | null = null

  return async (c, next) => {
    if (SAFE_METHODS.has(c.req.method)) {
      await next()
      return
    }
    if (!inner) {
      const env = getServerEnv(c.get('bindings'))
      inner = rateLimiter<AppEnv>({
        windowMs: env.RATE_LIMIT_WINDOW_SECONDS * 1000,
        limit: env.AUTH_RATE_LIMIT_PER_MIN,
        standardHeaders: env.RATE_LIMIT_STANDARD_HEADERS,
        keyGenerator: (ctx) =>
          `auth:${ctx.req.path}:${extractClientIp(ctx, env.TRUST_PROXY_HEADERS)}`,
        handler: () => {
          throw new RateLimitError(
            'Terlalu banyak percobaan autentikasi, silakan tunggu beberapa saat'
          )
        }
      })
    }
    return inner(c, next)
  }
}

export function aiRateLimitMiddleware(): MiddlewareHandler<AppEnv> {
  let inner: MiddlewareHandler<AppEnv> | null = null

  return async (c, next) => {
    if (SAFE_METHODS.has(c.req.method)) {
      await next()
      return
    }
    if (!inner) {
      const env = getServerEnv(c.get('bindings'))
      inner = rateLimiter<AppEnv>({
        windowMs: env.RATE_LIMIT_WINDOW_SECONDS * 1000,
        limit: env.AI_RATE_LIMIT_PER_MIN,
        standardHeaders: env.RATE_LIMIT_STANDARD_HEADERS,
        keyGenerator: (ctx) => {
          const actor = ctx.get('actor')
          const workspaceId = actor?.activeWorkspaceId ?? 'no-ws'
          const actorId = actor?.userId ?? extractClientIp(ctx, env.TRUST_PROXY_HEADERS)
          return `ai:${workspaceId}:${actorId}`
        },
        handler: () => {
          throw new RateLimitError(
            'Terlalu banyak permintaan pemindaian AI, silakan tunggu beberapa saat'
          )
        }
      })
    }
    return inner(c, next)
  }
}
