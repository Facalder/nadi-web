import 'server-only'
import type { ClientRateLimitInfo, Store } from 'hono-rate-limiter'
import type { AppEnv } from '@/server/api/types'
import { getLogger } from '@/server/logging/logger'

const MIN_KV_TTL_SECONDS = 60

export class KvRateLimitStore implements Store<AppEnv> {
  readonly localKeys = false
  readonly prefix: string
  private readonly kv: KVNamespace
  private windowMs = 60_000
  private readonly fallback = new Map<string, { hits: number; resetMs: number }>()

  constructor(kv: KVNamespace, prefix: string) {
    this.kv = kv
    this.prefix = prefix
  }

  init(options: { windowMs: number }): void {
    this.windowMs = options.windowMs
  }

  private bucketInfo(nowMs = Date.now()) {
    const bucket = Math.floor(nowMs / this.windowMs)
    const resetMs = (bucket + 1) * this.windowMs
    return { bucket, resetMs, resetTime: new Date(resetMs) }
  }

  private kvKey(key: string, bucket: number): string {
    return `${this.prefix}${bucket}:${key}`
  }

  private incrementFallback(key: string, resetMs: number): ClientRateLimitInfo {
    const existing = this.fallback.get(key)
    const hits = existing && existing.resetMs === resetMs ? existing.hits + 1 : 1
    this.fallback.set(key, { hits, resetMs })
    if (this.fallback.size > 500) {
      const now = Date.now()
      for (const [entryKey, entry] of this.fallback) {
        if (entry.resetMs <= now) this.fallback.delete(entryKey)
      }
    }
    return { totalHits: hits, resetTime: new Date(resetMs) }
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const { bucket, resetMs, resetTime } = this.bucketInfo()
    const storageKey = this.kvKey(key, bucket)
    const ttlSeconds = Math.max(MIN_KV_TTL_SECONDS, Math.ceil(this.windowMs / 1000))
    try {
      const raw = await this.kv.get(storageKey, 'text')
      const current = raw ? Number.parseInt(raw, 10) : 0
      const next = (Number.isFinite(current) && current > 0 ? current : 0) + 1
      await this.kv.put(storageKey, String(next), { expirationTtl: ttlSeconds })
      return { totalHits: next, resetTime }
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal mencatat rate limit di KV, memakai fallback memori')
      return this.incrementFallback(key, resetMs)
    }
  }

  async decrement(key: string): Promise<void> {
    const { bucket } = this.bucketInfo()
    const storageKey = this.kvKey(key, bucket)
    const ttlSeconds = Math.max(MIN_KV_TTL_SECONDS, Math.ceil(this.windowMs / 1000))
    try {
      const raw = await this.kv.get(storageKey, 'text')
      const current = raw ? Number.parseInt(raw, 10) : 0
      if (Number.isFinite(current) && current > 1) {
        await this.kv.put(storageKey, String(current - 1), { expirationTtl: ttlSeconds })
      } else {
        await this.kv.delete(storageKey)
      }
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal mengurangi rate limit di KV')
    }
  }

  async resetKey(key: string): Promise<void> {
    const { bucket } = this.bucketInfo()
    try {
      await this.kv.delete(this.kvKey(key, bucket))
    } catch (error) {
      getLogger().warn({ err: error }, 'Gagal mereset rate limit di KV')
    }
  }
}
