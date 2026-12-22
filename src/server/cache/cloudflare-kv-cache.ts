import 'server-only'
import type { CacheStore } from './types'

export class CloudflareKvCacheStore implements CacheStore {
  readonly driver = 'cloudflare-kv' as const
  private readonly kv: KVNamespace
  private readonly prefix: string
  private readonly minTtlSeconds: number
  private readonly defaultTtlSeconds: number
  private readonly versionTtlSeconds: number

  constructor(options: {
    kv: KVNamespace
    prefix: string
    minTtlSeconds: number
    defaultTtlSeconds: number
    versionTtlSeconds: number
  }) {
    this.kv = options.kv
    this.prefix = options.prefix
    this.minTtlSeconds = options.minTtlSeconds
    this.defaultTtlSeconds = options.defaultTtlSeconds
    this.versionTtlSeconds = options.versionTtlSeconds
  }

  private formatKey(key: string): string {
    return `${this.prefix}${key}`
  }

  private clampTtl(ttlSeconds: number): number {
    return Math.max(this.minTtlSeconds, Math.ceil(ttlSeconds))
  }

  async get<T>(key: string): Promise<T | null> {
    const raw = await this.kv.get(this.formatKey(key), 'text')
    if (raw === null) {
      return null
    }
    return JSON.parse(raw) as T
  }

  async set<T>(key: string, value: T, ttlSeconds = this.defaultTtlSeconds): Promise<void> {
    await this.kv.put(this.formatKey(key), JSON.stringify(value), {
      expirationTtl: this.clampTtl(ttlSeconds)
    })
  }

  async delete(key: string): Promise<void> {
    await this.kv.delete(this.formatKey(key))
  }

  async getVersion(namespace: string): Promise<number> {
    const existing = await this.get<number>(`version:${namespace}`)
    if (existing !== null) {
      return existing
    }
    await this.set(`version:${namespace}`, 1, this.versionTtlSeconds)
    return 1
  }

  async bumpVersion(namespace: string): Promise<number> {
    const current = await this.getVersion(namespace)
    const next = current + 1
    await this.set(`version:${namespace}`, next, this.versionTtlSeconds)
    return next
  }

  async ping(): Promise<boolean> {
    await this.kv.get(this.formatKey('health:probe'), 'text')
    return true
  }
}
