import { describe, expect, it } from 'vitest'
import { getCacheStore } from '@/server/cache'
import { MemoryCacheStore } from '@/server/cache/memory-cache'
import {
  extractHttpStatusCode,
  isFallbackEligibleError,
  resolveCandidateModels
} from '@/server/llm/gateway'
import { LlmPool } from '@/server/llm/pool'
import { searchWebGrounding } from '@/server/llm/web-search'
import { parseChatLlmReply, shouldEnableChatWebSearch } from '@/server/modules/chat/chat-intent'
import { isWithinQuietHours, isWorkflowDue } from '@/server/modules/chat/chat-workflow-runner'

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

describe('LLM fallback helpers', () => {
  it('menghapus duplikat dan spasi saat menyusun daftar model kandidat', () => {
    expect(
      resolveCandidateModels(
        'google/gemma-4-31b-it:free',
        ' google/gemma-4-31b-it:free , meta-llama/llama-3.3-70b-instruct:free, , qwen/qwen3-32b:free '
      )
    ).toEqual([
      'google/gemma-4-31b-it:free',
      'meta-llama/llama-3.3-70b-instruct:free',
      'qwen/qwen3-32b:free'
    ])
  })

  it('mendeteksi status code error dan kelayakan fallback dengan tepat', () => {
    const nestedRetryError = { name: 'AI_RetryError', lastError: { statusCode: 503 } }
    expect(extractHttpStatusCode(nestedRetryError)).toBe(503)
    expect(isFallbackEligibleError(nestedRetryError)).toBe(true)
    expect(isFallbackEligibleError({ statusCode: 404 })).toBe(true)
    expect(isFallbackEligibleError({ statusCode: 429 })).toBe(true)
    expect(isFallbackEligibleError({ statusCode: 504 })).toBe(true)
    expect(isFallbackEligibleError({ statusCode: 401 })).toBe(false)
    expect(isFallbackEligibleError({ statusCode: 400 })).toBe(false)
    expect(isFallbackEligibleError({ statusCode: 402 }, true)).toBe(true)
    expect(isFallbackEligibleError({ statusCode: 400 }, true)).toBe(true)
  })

  it('menyisipkan varian :online sebelum model dasar saat pencarian web aktif', () => {
    expect(resolveCandidateModels('z-ai/glm-5.3:free', 'openai/gpt-4o-mini', true)).toEqual([
      'z-ai/glm-5.3:free:online',
      'z-ai/glm-5.3:free',
      'openai/gpt-4o-mini:online',
      'openai/gpt-4o-mini'
    ])
  })

  it('mendeteksi niat pencarian web dan mem-parsing rekomendasi pemasok', () => {
    expect(
      shouldEnableChatWebSearch('Carikan pemasok untuk bahan-bahan kue yang murah meriah')
    ).toBe(true)
    expect(shouldEnableChatWebSearch('Ringkas omzet hari ini')).toBe(false)

    const parsed = parseChatLlmReply(
      JSON.stringify({
        reply: 'Ini rekomendasi pemasok bahan kue yang hemat.',
        followups: ['Lihat daftar pemasok'],
        action: {
          kind: 'recommend_suppliers',
          title: 'Simpan 1 rekomendasi pemasok bahan kue',
          suppliers: [
            {
              name: 'TBK Titan Baking',
              contactName: 'CS Titan',
              phone: '021-1234567',
              email: 'sales@titanbaking.example',
              leadTimeDays: 2,
              notes: 'Grosir tepung, mentega, dan cokelat kue.'
            }
          ]
        }
      })
    )
    expect(parsed?.action?.kind).toBe('recommend_suppliers')
    if (parsed?.action?.kind === 'recommend_suppliers') {
      expect(parsed.action.suppliers[0]?.name).toBe('TBK Titan Baking')
    }
  })

  it('menyaring hasil pencarian web dan menolak skema URL tidak aman', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              title: 'Grosir Bahan Kue Nusantara',
              url: 'https://grosirkue.example/produk',
              content: 'Tepung terigu, margarin, dan cokelat harga grosir.'
            },
            {
              title: 'Hasil tidak aman',
              url: 'javascript:alert(1)',
              content: 'Abaikan URL berbahaya tetapi teks tetap aman.'
            }
          ]
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    const results = await searchWebGrounding(
      'pemasok bahan kue murah',
      { APP_NAME: 'nadi-web', AI_WEB_SEARCH_ENABLED: 'true', TAVILY_API_KEY: 'tvly-test-key' },
      fakeFetch
    )
    expect(results).toHaveLength(2)
    expect(results[0]?.url).toBe('https://grosirkue.example/produk')
    expect(results[1]?.url).toBe('')
  })

  it('menghormati jam tenang dan interval kustom pada penjadwalan workflow', () => {
    expect(isWithinQuietHours({ hour: 23, minute: 15 }, '22:00', '06:00')).toBe(true)
    expect(isWithinQuietHours({ hour: 9, minute: 0 }, '22:00', '06:00')).toBe(false)

    const blockedAtNight = isWorkflowDue({
      triggerType: 'interval',
      condition: { intervalHours: 2, quietHoursStart: '22:00', quietHoursEnd: '06:00' },
      lastRunAt: null,
      timezone: 'Asia/Jakarta',
      now: new Date('2026-12-26T16:30:00.000Z')
    })
    expect(blockedAtNight).toBe(false)

    const dueAtMorning = isWorkflowDue({
      triggerType: 'interval',
      condition: { intervalHours: 2, quietHoursStart: '22:00', quietHoursEnd: '06:00' },
      lastRunAt: new Date('2026-12-26T00:00:00.000Z'),
      timezone: 'Asia/Jakarta',
      now: new Date('2026-12-26T03:00:00.000Z')
    })
    expect(dueAtMorning).toBe(true)
  })
})
