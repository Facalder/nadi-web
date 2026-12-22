import 'server-only'
import type { CacheStore } from './types'

type MemoryEntry = {
  value: string
  expiresAt: number
}

const DEFAULT_MAX_ENTRIES = 1000

export class MemoryCacheStore implements CacheStore {
  readonly driver = 'memory' as const
  private readonly store = new Map<string, MemoryEntry>()
  private readonly prefix: string
  private readonly defaultTtlSeconds: number
  private readonly versionTtlSeconds: number
  private readonly maxEntries: number

  constructor(options: {
    prefix: string
    defaultTtlSeconds: number
    versionTtlSeconds: number
    maxEntries?: number
  }) {
    this.prefix = options.prefix
    this.defaultTtlSeconds = options.defaultTtlSeconds
    this.versionTtlSeconds = options.versionTtlSeconds
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES
  }

  private formatKey(key: string): string {
    return `${this.prefix}${key}`
  }

  async get<T>(key: string): Promise<T | null> {
    const fullKey = this.formatKey(key)
    const entry = this.store.get(fullKey)
    if (!entry) {
      return null
    }
    if (Date.now() > entry.expiresAt) {
      this.store.delete(fullKey)
      return null
    }
    this.store.delete(fullKey)
    this.store.set(fullKey, entry)
    return JSON.parse(entry.value) as T
  }

  async set<T>(key: string, value: T, ttlSeconds = this.defaultTtlSeconds): Promise<void> {
    const fullKey = this.formatKey(key)
    if (this.store.has(fullKey)) {
      this.store.delete(fullKey)
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey)
      }
    }
    this.store.set(fullKey, {
      value: JSON.stringify(value),
      expiresAt: Date.now() + ttlSeconds * 1000
    })
  }

  async delete(key: string): Promise<void> {
    this.store.delete(this.formatKey(key))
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
    return true
  }
}
