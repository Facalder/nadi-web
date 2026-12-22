import 'server-only'
import { getServerEnv } from '@/server/env'
import { CloudflareKvCacheStore } from './cloudflare-kv-cache'
import { MemoryCacheStore } from './memory-cache'
import type { CacheStore } from './types'

let memorySingleton: MemoryCacheStore | null = null

export function getMemoryCacheStore(): MemoryCacheStore {
  if (memorySingleton) {
    return memorySingleton
  }
  const env = getServerEnv()
  memorySingleton = new MemoryCacheStore({
    prefix: env.CACHE_KEY_PREFIX,
    defaultTtlSeconds: env.CACHE_DEFAULT_TTL_SECONDS,
    versionTtlSeconds: env.CACHE_VERSION_TTL_SECONDS
  })
  return memorySingleton
}

export function getCacheStore(kvBinding?: KVNamespace): CacheStore {
  const env = getServerEnv()
  if (env.CACHE_DRIVER === 'cloudflare-kv' && kvBinding) {
    return new CloudflareKvCacheStore({
      kv: kvBinding,
      prefix: env.CACHE_KEY_PREFIX,
      minTtlSeconds: env.CACHE_MIN_TTL_SECONDS,
      defaultTtlSeconds: env.CACHE_DEFAULT_TTL_SECONDS,
      versionTtlSeconds: env.CACHE_VERSION_TTL_SECONDS
    })
  }
  return getMemoryCacheStore()
}
