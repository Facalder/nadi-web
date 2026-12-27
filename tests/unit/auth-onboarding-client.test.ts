import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, it } from 'vitest'
import { normalizeApiError } from '@/lib/axios'
import {
  changeFirstPasswordFormSchema,
  createWorkspaceFormSchema,
  isValidIanaTimezone,
  loginFormSchema,
  onboardingDraftSchema,
  quickProductSchema,
  registerFormSchema,
  resolveSafeNextPath,
  seedStarterRequestSchema,
  verifyOtpFormSchema
} from '@/shared/auth-schemas'
import { buildSecurityHeaders } from '@/shared/security-headers'
import { BUSINESS_TYPES } from '@/shared/enums'
import { PRODUCTS_CSV_TEMPLATE, STARTER_PRODUCT_TEMPLATES } from '@/shared/starter-templates'
import { parseCsvMatrix } from '@/server/modules/imports/imports-file-parser'
import { validateProductMatrix } from '@/server/modules/imports/imports-row-validator'

describe('Skema auth & onboarding bersama', () => {
  it('memvalidasi form login, register, OTP, ganti password, dan workspace', () => {
    expect(loginFormSchema.safeParse({ email: 'owner@toko.id', password: 'secret' }).success).toBe(
      true
    )
    expect(
      registerFormSchema.safeParse({
        name: 'Budi',
        email: 'owner@toko.id',
        password: 'Password123',
        confirmPassword: 'beda'
      }).success
    ).toBe(false)
    expect(verifyOtpFormSchema.safeParse({ email: 'owner@toko.id', otp: '123456' }).success).toBe(
      true
    )
    expect(
      changeFirstPasswordFormSchema.safeParse({
        currentPassword: 'Password123',
        newPassword: 'Password123',
        confirmPassword: 'Password123'
      }).success
    ).toBe(false)
    expect(
      createWorkspaceFormSchema.safeParse({
        name: 'Kopi Nadi',
        businessType: 'coffee_shop',
        businessTypeLabel: '',
        timezone: 'Asia/Jakarta'
      }).success
    ).toBe(true)
    expect(seedStarterRequestSchema.safeParse({ excludeSkus: ['KOPI-SUSU'] }).success).toBe(true)
    expect(
      quickProductSchema.safeParse({ name: 'Kopi Susu', price: '20000', stock: '5', unit: 'pcs' })
        .success
    ).toBe(true)
  })

  it('menjaga resolveSafeNextPath dari open redirect dan loop rute auth', () => {
    expect(resolveSafeNextPath('/pos', '/dashboard')).toBe('/pos')
    expect(resolveSafeNextPath('/dashboard?tab=1', '/dashboard')).toBe('/dashboard?tab=1')
    expect(resolveSafeNextPath('//evil.example', '/dashboard')).toBe('/dashboard')
    expect(resolveSafeNextPath('https://evil.example', '/dashboard')).toBe('/dashboard')
    expect(resolveSafeNextPath('\\evil', '/dashboard')).toBe('/dashboard')
    expect(resolveSafeNextPath('/\t/evil.example', '/dashboard')).toBe('/dashboard')
    expect(resolveSafeNextPath('/login', '/dashboard')).toBe('/dashboard')
    expect(resolveSafeNextPath('/register', '/dashboard')).toBe('/dashboard')
    expect(resolveSafeNextPath('/api/v1/health', '/dashboard')).toBe('/dashboard')
  })

  it('memvalidasi zona waktu IANA, skema draf onboarding, dan header CSP', () => {
    expect(isValidIanaTimezone('Asia/Jakarta')).toBe(true)
    expect(isValidIanaTimezone('Invalid/Zone')).toBe(false)
    expect(
      onboardingDraftSchema.safeParse({
        workspaceName: 'Toko',
        businessType: 'unknown_type',
        timezone: 'Asia/Jakarta',
        dataSetup: 'starter_pack',
        excludedStarterSkus: [],
        quickProducts: []
      }).success
    ).toBe(false)
    const headers = buildSecurityHeaders({ isProduction: true, hstsMaxAge: 31536000 })
    expect(headers.some((entry) => entry.key === 'Content-Security-Policy')).toBe(true)
  })

  it('mengizinkan foto menu dari tautan HTTPS tanpa membuka sumber lain di CSP', () => {
    const headers = buildSecurityHeaders({ isProduction: true, hstsMaxAge: 31536000 })
    const directives = headers
      .find((entry) => entry.key === 'Content-Security-Policy')
      ?.value.split('; ')
    expect(directives).toContain("img-src 'self' data: blob: https:")
    expect(directives).toContain("connect-src 'self'")
    expect(directives).toContain("script-src 'self' 'unsafe-inline'")
  })

  it('menjaga keselarasan template CSV dan SKU starter dengan validator backend', () => {
    const validated = validateProductMatrix(parseCsvMatrix(PRODUCTS_CSV_TEMPLATE))
    expect(validated.errors).toHaveLength(0)
    expect(validated.validRows.length).toBeGreaterThanOrEqual(2)

    for (const businessType of BUSINESS_TYPES) {
      const skus = STARTER_PRODUCT_TEMPLATES[businessType].map((item) => item.sku)
      expect(new Set(skus).size).toBe(skus.length)
    }
  })
})

describe('normalizeApiError untuk Hono envelope dan raw Better Auth error', () => {
  it('membaca code dan message langsung dari respons raw Better Auth', () => {
    const error = new AxiosError('Forbidden', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 403,
      statusText: 'Forbidden',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Email wajib diaktifkan terlebih dahulu'
      }
    })
    const normalized = normalizeApiError(error)
    expect(normalized.status).toBe(403)
    expect(normalized.code).toBe('EMAIL_NOT_VERIFIED')
    expect(normalized.message).toBe('Email wajib diaktifkan terlebih dahulu')
  })

  it('membaca envelope error standar Hono beserta issues', () => {
    const error = new AxiosError('Unprocessable Entity', 'ERR_BAD_REQUEST', undefined, undefined, {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validasi input gagal',
          issues: [{ path: 'name', message: 'Nama toko minimal 2 karakter' }]
        },
        meta: { requestId: 'req-123', timestamp: new Date().toISOString() }
      }
    })
    const normalized = normalizeApiError(error)
    expect(normalized.status).toBe(422)
    expect(normalized.code).toBe('VALIDATION_ERROR')
    expect(normalized.issues).toEqual([{ path: 'name', message: 'Nama toko minimal 2 karakter' }])
  })
})
