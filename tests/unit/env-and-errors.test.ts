import { HTTPException } from 'hono/http-exception'
import { describe, expect, it } from 'vitest'
import { ZodError, z } from 'zod'
import { toAppError } from '@/server/api/errors'
import { resolveAllowedOrigins, validateServerEnv } from '@/server/env'
import { ApiClientError, normalizeOperationalError } from '@/shared/api-error'
import { formatDurationLabelId, mbToBytes, parsePublicEnv } from '@/shared/env'

describe('serverEnvSchema fail-fast', () => {
  it('gagal saat APP_NAME kosong', () => {
    expect(() => validateServerEnv({})).toThrow()
  })

  it('gagal saat DB_DEFAULT_PAGE_LIMIT melebihi DB_MAX_PAGE_LIMIT', () => {
    expect(() =>
      validateServerEnv({
        APP_NAME: 'nadi-web',
        DB_DEFAULT_PAGE_LIMIT: '150',
        DB_MAX_PAGE_LIMIT: '100'
      })
    ).toThrow()
  })

  it('gagal saat CACHE_DEFAULT_TTL_SECONDS lebih kecil dari CACHE_MIN_TTL_SECONDS', () => {
    expect(() =>
      validateServerEnv({
        APP_NAME: 'nadi-web',
        CACHE_MIN_TTL_SECONDS: '120',
        CACHE_DEFAULT_TTL_SECONDS: '60'
      })
    ).toThrow()
  })

  it('menerima konfigurasi valid', () => {
    const parsed = validateServerEnv({ APP_NAME: 'nadi-web' })
    expect(parsed.APP_NAME).toBe('nadi-web')
    expect(parsed.CACHE_DRIVER).toBe('memory')
    expect(parsed.RATE_LIMIT_DRIVER).toBe('cloudflare-d1')
    expect(parsed.TELEMETRY_RATE_LIMIT_PER_MIN).toBe(20)
    expect(parsed.AI_MAX_PRICE_CHANGE_PERCENT).toBe(20)
    expect(parsed.OPENROUTER_BASE_URL).toBe('https://openrouter.ai/api/v1')
    expect(parsed.AI_MODEL_ID).toBe('z-ai/glm-5.3:free')
  })

  it('menolak batas konfigurasi server dan publik yang tidak valid', () => {
    expect(() =>
      validateServerEnv({
        APP_NAME: 'nadi-web',
        AI_MAX_OUTPUT_TOKENS: '4000',
        AI_BATCH_OUTPUT_TOKENS: '2000'
      })
    ).toThrow()
    expect(() =>
      validateServerEnv({
        APP_NAME: 'nadi-web',
        AI_MAX_PRICE_CHANGE_PERCENT: '150'
      })
    ).toThrow()
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_PULSE_FAST_MS: '40000',
        NEXT_PUBLIC_PULSE_NORMAL_MS: '20000'
      })
    ).toThrow()
    expect(mbToBytes(2)).toBe(2 * 1024 * 1024)
    expect(formatDurationLabelId(86400)).toBe('24 jam')
    expect(formatDurationLabelId(14400)).toBe('4 jam')
    expect(formatDurationLabelId(600)).toBe('10 menit')
    expect(formatDurationLabelId(45)).toBe('45 detik')
  })

  it('memvalidasi DEV_ALLOWED_ORIGINS dan hanya mengaktifkannya di luar produksi', () => {
    expect(() =>
      validateServerEnv({
        APP_NAME: 'nadi-web',
        DEV_ALLOWED_ORIGINS: 'not-a-url'
      })
    ).toThrow()

    const devEnv = validateServerEnv({
      APP_NAME: 'nadi-web',
      NODE_ENV: 'development',
      BETTER_AUTH_URL: 'http://localhost:3000',
      DEV_ALLOWED_ORIGINS: 'http://192.168.111.24:3000, https://dev.example.com/path'
    })
    const devOrigins = resolveAllowedOrigins(devEnv, 'http://localhost:3000')
    expect(devOrigins.has('http://localhost:3000')).toBe(true)
    expect(devOrigins.has('http://192.168.111.24:3000')).toBe(true)
    expect(devOrigins.has('https://dev.example.com')).toBe(true)

    const prodEnv = validateServerEnv({
      APP_NAME: 'nadi-web',
      NODE_ENV: 'production',
      BETTER_AUTH_SECRET: 'a'.repeat(32),
      RESEND_API_KEY: 're_test_key',
      BETTER_AUTH_URL: 'https://nadipos.biz.id',
      DEV_ALLOWED_ORIGINS: 'http://192.168.111.24:3000'
    })
    const prodOrigins = resolveAllowedOrigins(prodEnv, 'https://nadipos.biz.id')
    expect(prodOrigins.has('https://nadipos.biz.id')).toBe(true)
    expect(prodOrigins.has('http://192.168.111.24:3000')).toBe(false)
  })
})

describe('toAppError dan normalizeOperationalError', () => {
  it('memetakan SQLITE_CONSTRAINT_UNIQUE menjadi 409 ConflictError', () => {
    const err = new Error(
      'D1_ERROR: UNIQUE constraint failed: user.email (SQLITE_CONSTRAINT_UNIQUE)'
    )
    const mapped = toAppError(err)
    expect(mapped.statusCode).toBe(409)
    expect(mapped.code).toBe('CONFLICT')
  })

  it('memetakan SQLITE_CONSTRAINT_FOREIGNKEY menjadi 400 BadRequestError', () => {
    const err = new Error('SQLITE_CONSTRAINT_FOREIGNKEY: FOREIGN KEY constraint failed')
    const mapped = toAppError(err)
    expect(mapped.statusCode).toBe(400)
    expect(mapped.code).toBe('FOREIGN_KEY_VIOLATION')
  })

  it('memetakan SQLITE_BUSY menjadi 503 ServiceUnavailableError', () => {
    const err = new Error('SQLITE_BUSY: database is locked')
    const mapped = toAppError(err)
    expect(mapped.statusCode).toBe(503)
    expect(mapped.code).toBe('SERVICE_UNAVAILABLE')
  })

  it('tidak menyamarkan galat struktur database sebagai database sibuk', () => {
    expect(toAppError(new Error('D1_ERROR: no such column: item_type')).statusCode).toBe(500)
    expect(toAppError(new Error('D1_ERROR: no such table: stock_count_tasks')).statusCode).toBe(500)
    expect(toAppError(new Error('D1_ERROR: database is locked')).statusCode).toBe(503)
  })

  it('memetakan ZodError menjadi 422 ValidationError', () => {
    const result = z.object({ name: z.string().min(2) }).safeParse({ name: '' })
    expect(result.success).toBe(false)
    if (!result.success) {
      const mapped = toAppError(new ZodError(result.error.issues))
      expect(mapped.statusCode).toBe(422)
      expect(mapped.issues?.length).toBeGreaterThan(0)
    }
  })

  it('menyembunyikan requestId pada error 4xx namun menyertakannya pada 5xx', () => {
    const clientErr = normalizeOperationalError(
      new ApiClientError({
        status: 400,
        code: 'BAD_REQUEST',
        message: 'Input salah',
        requestId: 'req-400'
      })
    )
    expect(clientErr.requestId).toBeUndefined()

    const serverErr = normalizeOperationalError(
      new ApiClientError({
        status: 500,
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Detail internal',
        requestId: 'req-500'
      })
    )
    expect(serverErr.requestId).toBe('req-500')
    expect(serverErr.message).not.toContain('Detail internal')
  })

  it('mensanitasi pesan HTTPException 5xx dan mempertahankan issues pada 422', () => {
    const mappedHttp = toAppError(new HTTPException(500, { message: 'select * from secret_tbl' }))
    expect(mappedHttp.statusCode).toBe(500)
    expect(mappedHttp.isOperational).toBe(false)
    expect(mappedHttp.message).not.toContain('secret_tbl')

    const validationErr = normalizeOperationalError(
      new ApiClientError({
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'Validasi input gagal',
        issues: [{ path: 'email', message: 'Email tidak valid' }]
      })
    )
    expect(validationErr.issues).toEqual([{ path: 'email', message: 'Email tidak valid' }])
  })
})
