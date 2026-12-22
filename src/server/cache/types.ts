import 'server-only'

export type CacheStore = {
  readonly driver: 'memory' | 'cloudflare-kv'
  get<T>(key: string): Promise<T | null>
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>
  delete(key: string): Promise<void>
  getVersion(namespace: string): Promise<number>
  bumpVersion(namespace: string): Promise<number>
  ping(): Promise<boolean>
}
