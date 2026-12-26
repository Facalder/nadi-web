import 'server-only'
import type { Context, MiddlewareHandler } from 'hono'
import { rateLimiter } from 'hono-rate-limiter'
import { RateLimitError } from '@/server/api/errors'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv, type ServerEnv } from '@/server/env'
import { resolveActorFromHeaders } from '@/server/modules/auth/auth.service'
import { extractClientIp } from '@/server/rate-limit'
import { KvRateLimitStore } from '@/server/rate-limit/kv-store'
import type { AppEnv } from '../types'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function resolveBindings(c: Context<AppEnv>): RuntimeBindings {
  return c.get('bindings') ?? c.env ?? {}
}

function createRateLimitStore(bindings: RuntimeBindings, env: ServerEnv, scope: string) {
  if (env.RATE_LIMIT_DRIVER === 'cloudflare-kv' && bindings.CACHE_KV) {
    return new KvRateLimitStore(bindings.CACHE_KV, `${env.CACHE_KEY_PREFIX}rl:${scope}:`)
  }
  return undefined
}

async function resolvePrincipalKey(
  c: Context<AppEnv>,
  trustProxyHeaders: boolean
): Promise<string> {
  let actor = c.get('actor')
  if (!actor && c.req.header('cookie')) {
    try {
      actor = await resolveActorFromHeaders(c.req.raw.headers, resolveBindings(c))
      c.set('actor', actor)
    } catch {
      actor = null
    }
  }
  if (actor?.userId) {
    return `user:${actor.userId}`
  }
  return `ip:${extractClientIp(c, trustProxyHeaders)}`
}

export function apiRateLimitMiddleware(maxRequestsPerMin?: number): MiddlewareHandler<AppEnv> {
  let inner: MiddlewareHandler<AppEnv> | null = null

  return async (c, next) => {
    if (!inner) {
      const bindings = resolveBindings(c)
      const env = getServerEnv(bindings)
      const limit = maxRequestsPerMin ?? env.API_RATE_LIMIT_PER_MIN
      inner = rateLimiter<AppEnv>({
        windowMs: env.RATE_LIMIT_WINDOW_SECONDS * 1000,
        limit,
        standardHeaders: env.RATE_LIMIT_STANDARD_HEADERS,
        store: createRateLimitStore(bindings, env, 'api'),
        keyGenerator: async (ctx) =>
          `${ctx.req.path}:${await resolvePrincipalKey(ctx, env.TRUST_PROXY_HEADERS)}`,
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
      const bindings = resolveBindings(c)
      const env = getServerEnv(bindings)
      inner = rateLimiter<AppEnv>({
        windowMs: env.RATE_LIMIT_WINDOW_SECONDS * 1000,
        limit: env.AUTH_RATE_LIMIT_PER_MIN,
        standardHeaders: env.RATE_LIMIT_STANDARD_HEADERS,
        store: createRateLimitStore(bindings, env, 'auth'),
        keyGenerator: async (ctx) =>
          `auth:${ctx.req.path}:${await resolvePrincipalKey(ctx, env.TRUST_PROXY_HEADERS)}`,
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
      const bindings = resolveBindings(c)
      const env = getServerEnv(bindings)
      inner = rateLimiter<AppEnv>({
        windowMs: env.RATE_LIMIT_WINDOW_SECONDS * 1000,
        limit: env.AI_RATE_LIMIT_PER_MIN,
        standardHeaders: env.RATE_LIMIT_STANDARD_HEADERS,
        store: createRateLimitStore(bindings, env, 'ai'),
        keyGenerator: async (ctx) => {
          const actor = ctx.get('actor')
          const workspaceId = actor?.activeWorkspaceId ?? 'no-ws'
          const principal = await resolvePrincipalKey(ctx, env.TRUST_PROXY_HEADERS)
          return `ai:${workspaceId}:${principal}`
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
