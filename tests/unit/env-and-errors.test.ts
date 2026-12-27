import { HTTPException } from 'hono/http-exception'
import { describe, expect, it } from 'vitest'
import { ZodError, z } from 'zod'
import { toAppError } from '@/server/api/errors'
import { validateServerEnv } from '@/server/env'
import { ApiClientError, normalizeOperationalError } from '@/shared/api-error'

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
    expect(parsed.OPENROUTER_BASE_URL).toBe('https://openrouter.ai/api/v1')
    expect(parsed.AI_MODEL_ID).toBe('z-ai/glm-5.3:free')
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
