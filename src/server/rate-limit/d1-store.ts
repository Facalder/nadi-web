import 'server-only'
import type { ClientRateLimitInfo, Store } from 'hono-rate-limiter'
import type { AppEnv } from '@/server/api/types'
import { getLogger } from '@/server/logging/logger'

const UPSERT_HIT_SQL = `
INSERT INTO rate_limit_buckets (bucket_key, hits, reset_at)
VALUES (?1, 1, ?2)
ON CONFLICT(bucket_key) DO UPDATE SET
  hits = CASE WHEN reset_at <= ?3 THEN 1 ELSE hits + 1 END,
  reset_at = CASE WHEN reset_at <= ?3 THEN excluded.reset_at ELSE reset_at END
RETURNING hits, reset_at
`

const DECREMENT_HIT_SQL = `
UPDATE rate_limit_buckets
SET hits = CASE WHEN hits > 0 THEN hits - 1 ELSE 0 END
WHERE bucket_key = ?1
`

const DELETE_KEY_SQL = `DELETE FROM rate_limit_buckets WHERE bucket_key = ?1`
const PURGE_EXPIRED_SQL = `DELETE FROM rate_limit_buckets WHERE reset_at <= ?1`

export async function incrementD1BucketAtomic(
  d1: D1Database,
  storageKey: string,
  windowMs: number,
  nowMs = Date.now()
): Promise<ClientRateLimitInfo> {
  const bucket = Math.floor(nowMs / windowMs)
  const resetMs = (bucket + 1) * windowMs
  const row = await d1
    .prepare(UPSERT_HIT_SQL)
    .bind(storageKey, resetMs, nowMs)
    .first<{ hits: number; reset_at: number }>()
  return {
    totalHits: Number(row?.hits ?? 1),
    resetTime: new Date(Number(row?.reset_at ?? resetMs))
  }
}

export async function acquireAtomicCooldown(
  d1: D1Database,
  cooldownKey: string,
  cooldownMs: number,
  nowMs = Date.now()
): Promise<boolean> {
  const resetMs = nowMs + cooldownMs
  const row = await d1
    .prepare(UPSERT_HIT_SQL)
    .bind(cooldownKey, resetMs, nowMs)
    .first<{ hits: number; reset_at: number }>()
  return Number(row?.hits ?? 1) === 1
}

export async function releaseAtomicCooldown(d1: D1Database, cooldownKey: string): Promise<void> {
  await d1.prepare(DELETE_KEY_SQL).bind(cooldownKey).run()
}

export async function purgeExpiredRateLimitBuckets(
  d1: D1Database,
  nowMs = Date.now()
): Promise<void> {
  await d1.prepare(PURGE_EXPIRED_SQL).bind(nowMs).run()
}

export class D1RateLimitStore implements Store<AppEnv> {
  readonly localKeys = false
  readonly prefix: string
  private readonly d1: D1Database
  private windowMs = 60_000
  private readonly fallback = new Map<string, { hits: number; resetMs: number }>()

  constructor(d1: D1Database, prefix: string) {
    this.d1 = d1
    this.prefix = prefix
  }

  init(options: { windowMs: number }): void {
    this.windowMs = options.windowMs
  }

  private storageKey(key: string): string {
    return `${this.prefix}${key}`.slice(0, 240)
  }

  private incrementFallback(key: string, nowMs: number): ClientRateLimitInfo {
    const bucket = Math.floor(nowMs / this.windowMs)
    const resetMs = (bucket + 1) * this.windowMs
    const existing = this.fallback.get(key)
    const hits = existing && existing.resetMs === resetMs ? existing.hits + 1 : 1
    this.fallback.set(key, { hits, resetMs })
    if (this.fallback.size > 500) {
      for (const [entryKey, entry] of this.fallback) {
        if (entry.resetMs <= nowMs) this.fallback.delete(entryKey)
      }
    }
    return { totalHits: hits, resetTime: new Date(resetMs) }
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const nowMs = Date.now()
    try {
      return await incrementD1BucketAtomic(this.d1, this.storageKey(key), this.windowMs, nowMs)
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal mencatat rate limit di D1, memakai fallback memori')
      return this.incrementFallback(key, nowMs)
    }
  }

  async decrement(key: string): Promise<void> {
    try {
      await this.d1.prepare(DECREMENT_HIT_SQL).bind(this.storageKey(key)).run()
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal mengurangi rate limit di D1')
    }
  }

  async resetKey(key: string): Promise<void> {
    try {
      await this.d1.prepare(DELETE_KEY_SQL).bind(this.storageKey(key)).run()
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal mereset rate limit di D1')
    }
  }
}
