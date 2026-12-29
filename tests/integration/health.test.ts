import { env as cfEnv } from 'cloudflare:workers'
import { beforeAll, describe, expect, it } from 'vitest'
import app from '@/server/api/app'
import { CloudflareKvCacheStore } from '@/server/cache/cloudflare-kv-cache'
import { resetServerEnvCache } from '@/server/env'

type TestBindings = {
  DB: D1Database
  CACHE_KV: KVNamespace
  R2_BUCKET: R2Bucket
}

describe('Integrasi Hono API + Cloudflare D1 & KV di workerd', () => {
  beforeAll(() => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    process.env.CACHE_DRIVER = 'cloudflare-kv'
    resetServerEnvCache()
  })

  it('GET /api/v1/health memeriksa D1 dan KV binding secara langsung', async () => {
    const bindings = cfEnv as unknown as TestBindings
    const res = await app.request(
      'http://localhost:3000/api/v1/health',
      { method: 'GET' },
      bindings
    )

    expect(res.status).toBe(200)
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('cache-control')).toContain('no-store')

    const body = (await res.json()) as {
      success: boolean
      data: {
        status: string
        checks: {
          d1: string
          cache: { driver: string; status: string }
        }
      }
      meta: { requestId: string }
    }

    expect(body.success).toBe(true)
    expect(body.data.status).toBe('ok')
    expect(body.data.checks.d1).toBe('ok')
    expect(body.data.checks.cache.driver).toBe('cloudflare-kv')
    expect(body.data.checks.cache.status).toBe('ok')
    expect(body.meta.requestId.length).toBeGreaterThan(0)
  })

  it('CloudflareKvCacheStore menyimpan dan membaca data dari KV binding', async () => {
    const bindings = cfEnv as unknown as TestBindings
    const kvStore = new CloudflareKvCacheStore({
      kv: bindings.CACHE_KV,
      prefix: 'int:',
      minTtlSeconds: 60,
      defaultTtlSeconds: 120,
      versionTtlSeconds: 300
    })

    await kvStore.set('sample', { ok: true })
    const value = await kvStore.get<{ ok: boolean }>('sample')
    expect(value).toEqual({ ok: true })
  })

  it('R2_BUCKET binding dapat menulis dan membaca objek di Miniflare', async () => {
    const bindings = cfEnv as unknown as TestBindings
    await bindings.R2_BUCKET.put('health-check.txt', 'ok')
    const obj = await bindings.R2_BUCKET.get('health-check.txt')
    expect(obj).not.toBeNull()
    expect(await obj?.text()).toBe('ok')
    await bindings.R2_BUCKET.delete('health-check.txt')
  })

  it('mengembalikan 404 terstandar untuk rute tidak dikenal', async () => {
    const bindings = cfEnv as unknown as TestBindings
    const res = await app.request(
      'http://localhost:3000/api/v1/tidak-ada',
      { method: 'GET' },
      bindings
    )
    expect(res.status).toBe(404)
    const body = (await res.json()) as { success: boolean; error: { code: string } }
    expect(body.success).toBe(false)
    expect(body.error.code).toBe('ROUTE_NOT_FOUND')
  })
})

describe('Middleware CSRF & origin pengembangan remote', () => {
  beforeAll(() => {
    process.env.APP_NAME = 'nadi-web'
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    process.env.CACHE_DRIVER = 'cloudflare-kv'
    resetServerEnvCache()
  })

  it('memblokir mutasi lintas situs lewat middleware CSRF', async () => {
    const bindings = cfEnv as unknown as TestBindings
    const res = await app.request(
      'http://localhost:3000/api/v1/health',
      {
        method: 'POST',
        headers: {
          origin: 'https://evil.example',
          'sec-fetch-site': 'cross-site'
        }
      },
      bindings
    )

    expect(res.status).toBe(403)
    const body = (await res.json()) as { success: boolean; error: { code: string } }
    expect(body.success).toBe(false)
    expect(body.error.code).toBe('FORBIDDEN')
  })

  it('memblokir mutasi dengan cookie yang menghilangkan origin dan sec-fetch-site', async () => {
    const bindings = cfEnv as unknown as TestBindings
    const res = await app.request(
      'http://localhost:3000/api/v1/health',
      {
        method: 'POST',
        headers: {
          cookie: 'session=dummy'
        }
      },
      bindings
    )

    expect(res.status).toBe(403)
    const body = (await res.json()) as { success: boolean; error: { code: string } }
    expect(body.success).toBe(false)
    expect(body.error.code).toBe('FORBIDDEN')
  })

  it('mengizinkan mutasi dari origin yang terdaftar di DEV_ALLOWED_ORIGINS saat non-production', async () => {
    const baseBindings = cfEnv as unknown as TestBindings
    const bindings = {
      ...baseBindings,
      DEV_ALLOWED_ORIGINS: 'http://192.168.111.24:3000'
    }
    const allowedRes = await app.request(
      'http://192.168.111.24:3000/api/v1/health',
      {
        method: 'POST',
        headers: {
          origin: 'http://192.168.111.24:3000',
          'sec-fetch-site': 'same-origin'
        }
      },
      bindings
    )
    expect(allowedRes.status).toBe(404)

    const blockedRes = await app.request(
      'http://192.168.111.99:3000/api/v1/health',
      {
        method: 'POST',
        headers: {
          origin: 'http://192.168.111.99:3000',
          'sec-fetch-site': 'same-origin'
        }
      },
      bindings
    )
    expect(blockedRes.status).toBe(403)
  })
})
