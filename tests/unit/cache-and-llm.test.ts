import { describe, expect, it } from 'vitest'
import { getCacheStore } from '@/server/cache'
import { MemoryCacheStore } from '@/server/cache/memory-cache'
import { LlmPool } from '@/server/llm/pool'

describe('MemoryCacheStore', () => {
  it('menyimpan, mengambil, dan melakukan eviksi LRU saat kapasitas penuh', async () => {
    const cache = new MemoryCacheStore({
      prefix: 'test:',
      defaultTtlSeconds: 60,
      versionTtlSeconds: 120,
      maxEntries: 2
    })

    await cache.set('a', 1)
    await cache.set('b', 2)
    expect(await cache.get<number>('a')).toBe(1)

    await cache.set('c', 3)
    expect(await cache.get<number>('b')).toBeNull()
    expect(await cache.get<number>('a')).toBe(1)
    expect(await cache.get<number>('c')).toBe(3)
  })

  it('menaikkan versi namespace dengan konsisten', async () => {
    const cache = new MemoryCacheStore({
      prefix: 'v:',
      defaultTtlSeconds: 60,
      versionTtlSeconds: 120
    })

    expect(await cache.getVersion('health')).toBe(1)
    expect(await cache.bumpVersion('health')).toBe(2)
  })

  it('memilih cloudflare-kv saat bindingOverrides menetapkan CACHE_DRIVER cloudflare-kv', () => {
    const fakeKv = {
      get: async () => null,
      put: async () => {},
      delete: async () => {}
    } as unknown as KVNamespace
    const store = getCacheStore(fakeKv, {
      APP_NAME: 'nadi-web',
      CACHE_DRIVER: 'cloudflare-kv'
    })
    expect(store.driver).toBe('cloudflare-kv')
  })
})

describe('LlmPool', () => {
  it('menolak permintaan baru saat cooldown aktif dan melampaui konkurensi', async () => {
    const pool = new LlmPool({ maxConcurrency: 1, cooldownSeconds: 10 })

    let releaseFirst: (() => void) | undefined
    const pending = pool.run(
      () =>
        new Promise<string>((resolve) => {
          releaseFirst = () => resolve('done')
        })
    )

    await expect(pool.run(async () => 'second')).rejects.toThrow('LLM_CONCURRENCY_EXCEEDED')
    releaseFirst?.()
    await expect(pending).resolves.toBe('done')

    pool.markRateLimited()
    await expect(pool.run(async () => 'cooled')).rejects.toThrow('LLM_COOLDOWN_ACTIVE')
  })
})
