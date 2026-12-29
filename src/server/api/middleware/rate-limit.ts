import 'server-only'
import type { Context, MiddlewareHandler } from 'hono'
import { rateLimiter } from 'hono-rate-limiter'
import { RateLimitError } from '@/server/api/errors'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv, type ServerEnv } from '@/server/env'
import { resolveActorFromHeaders } from '@/server/modules/auth/auth.service'
import { extractClientIp } from '@/server/rate-limit'
import { D1RateLimitStore, incrementD1BucketAtomic } from '@/server/rate-limit/d1-store'
import { KvRateLimitStore } from '@/server/rate-limit/kv-store'
import type { AppEnv } from '../types'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

function resolveBindings(c: Context<AppEnv>): RuntimeBindings {
  return c.get('bindings') ?? c.env ?? {}
}

function createRateLimitStore(bindings: RuntimeBindings, env: ServerEnv, scope: string) {
  if (env.RATE_LIMIT_DRIVER === 'memory') {
    return undefined
  }
  if (env.RATE_LIMIT_DRIVER === 'cloudflare-d1') {
    if (bindings.DB) {
      return new D1RateLimitStore(bindings.DB, `${env.CACHE_KEY_PREFIX}rl:${scope}:`)
    }
    if (bindings.CACHE_KV) {
      return new KvRateLimitStore(bindings.CACHE_KV, `${env.CACHE_KEY_PREFIX}rl:${scope}:`)
    }
    return undefined
  }
  if (bindings.CACHE_KV) {
    return new KvRateLimitStore(bindings.CACHE_KV, `${env.CACHE_KEY_PREFIX}rl:${scope}:`)
  }
  return bindings.DB
    ? new D1RateLimitStore(bindings.DB, `${env.CACHE_KEY_PREFIX}rl:${scope}:`)
    : undefined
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

async function extractEmailBucketKey(c: Context<AppEnv>): Promise<string | null> {
  const contentType = c.req.header('content-type') ?? ''
  if (!contentType.includes('application/json')) return null
  try {
    const parsed = (await c.req.raw.clone().json()) as { email?: unknown } | null
    if (!parsed || typeof parsed.email !== 'string') return null
    const normalized = parsed.email.trim().toLowerCase()
    if (!normalized || normalized.length > 256) return null
    const hashBytes = new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized))
    )
    const digest = Array.from(hashBytes.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join(
      ''
    )
    return `acct:${digest}`
  } catch {
    return null
  }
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
    const bindings = resolveBindings(c)
    const env = getServerEnv(bindings)
    const windowMs = env.RATE_LIMIT_WINDOW_SECONDS * 1000
    const limit = env.AUTH_RATE_LIMIT_PER_MIN

    if (env.RATE_LIMIT_DRIVER !== 'memory' && bindings.DB) {
      const accountKey = await extractEmailBucketKey(c)
      if (accountKey) {
        try {
          const info = await incrementD1BucketAtomic(
            bindings.DB,
            `${env.CACHE_KEY_PREFIX}rl:auth-acct:${c.req.path}:${accountKey}`,
            windowMs
          )
          if (info.totalHits > limit) {
            throw new RateLimitError(
              'Terlalu banyak percobaan autentikasi untuk akun ini, silakan tunggu beberapa saat'
            )
          }
        } catch (error) {
          if (error instanceof RateLimitError) throw error
        }
      }
    }

    if (!inner) {
      inner = rateLimiter<AppEnv>({
        windowMs,
        limit,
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

export function telemetryRateLimitMiddleware(): MiddlewareHandler<AppEnv> {
  let inner: MiddlewareHandler<AppEnv> | null = null

  return async (c, next) => {
    if (!inner) {
      const bindings = resolveBindings(c)
      const env = getServerEnv(bindings)
      inner = rateLimiter<AppEnv>({
        windowMs: env.RATE_LIMIT_WINDOW_SECONDS * 1000,
        limit: env.TELEMETRY_RATE_LIMIT_PER_MIN,
        standardHeaders: env.RATE_LIMIT_STANDARD_HEADERS,
        store: createRateLimitStore(bindings, env, 'telemetry'),
        keyGenerator: async (ctx) =>
          `telemetry:${await resolvePrincipalKey(ctx, env.TRUST_PROXY_HEADERS)}`,
        handler: () => {
          throw new RateLimitError()
        }
      })
    }
    return inner(c, next)
  }
}
