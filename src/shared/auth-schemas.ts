import { z } from 'zod'
import { APP_CONSTANTS } from '@/shared/constants'
import { BUSINESS_TYPES, PRODUCT_UNITS } from '@/shared/enums'
import { starterSeedProductSchema } from '@/shared/starter-seed-schemas'

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Masukkan alamat email.')
  .email('Format email belum sesuai.')

export const newPasswordSchema = z
  .string()
  .min(
    APP_CONSTANTS.MIN_PASSWORD_LENGTH,
    `Kata sandi minimal ${APP_CONSTANTS.MIN_PASSWORD_LENGTH} karakter.`
  )
  .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH, 'Kata sandi terlalu panjang.')

export const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Masukkan kata sandi.')
})

export const registerFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama lengkap minimal 2 karakter.')
      .max(100, 'Nama lengkap maksimal 100 karakter.'),
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Ulangi kata sandi kamu.')
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi kata sandi belum sama.'
  })

export const forgotPasswordFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Masukkan alamat email terdaftar.')
    .email('Format email belum sesuai.')
})

export const emailOnlyFormSchema = z.object({
  email: emailSchema
})

export const sendVerificationOtpRequestSchema = z
  .object({
    email: emailSchema,
    type: z.enum(['email-verification', 'sign-in', 'forget-password'])
  })
  .strict()

export const verifyOtpFormSchema = z.object({
  email: emailSchema,
  otp: z.string().regex(/^\d{6}$/, 'Masukkan lengkap 6 angka dari email kamu.')
})

export const resetPasswordFormSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Ulangi kata sandi baru kamu.')
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi kata sandi belum sama.'
  })

export const changeFirstPasswordFormSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Masukkan kata sandi sementara.')
      .max(APP_CONSTANTS.MAX_PASSWORD_LENGTH),
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Ulangi kata sandi baru kamu.')
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'Kata sandi baru harus berbeda dari kata sandi sementara.'
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi kata sandi belum sama.'
  })

export function isValidIanaTimezone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

export const businessTypeFields = {
  businessType: z.enum(BUSINESS_TYPES),
  businessTypeLabel: z.string().trim().max(40, 'Jenis usaha maksimal 40 karakter.')
}

export const BUSINESS_TYPE_LABEL_ISSUE = {
  path: ['businessTypeLabel'],
  message: 'Tulis jenis makanan atau minuman yang kamu jual.'
}

export function hasBusinessTypeLabel(value: {
  businessType?: string
  businessTypeLabel?: string | null
}): boolean {
  return value.businessType !== 'other_fnb' || (value.businessTypeLabel?.trim().length ?? 0) >= 2
}

export const createWorkspaceFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama toko minimal 2 karakter.')
      .max(100, 'Nama toko maksimal 100 karakter.'),
    ...businessTypeFields,
    timezone: z.string().trim().min(3).max(64).refine(isValidIanaTimezone, {
      message: 'Zona waktu tidak valid.'
    })
  })
  .refine(hasBusinessTypeLabel, BUSINESS_TYPE_LABEL_ISSUE)

export const onboardingDraftSchema = z.object({
  workspaceName: z.string().max(100),
  businessType: z.preprocess(
    (value) => (value === 'retail' || value === 'fashion' ? 'culinary' : value),
    z.enum(BUSINESS_TYPES)
  ),
  businessTypeLabel: z.string().max(40).optional(),
  timezone: z.string().trim().min(3).max(64).refine(isValidIanaTimezone),
  dataSetup: z.enum(['starter_pack', 'manual_quick', 'import_csv', 'skip']),
  excludedStarterSkus: z.array(z.string().max(40)).max(50),
  customStarterLabel: z.string().max(40).optional(),
  customStarterItems: z.array(starterSeedProductSchema).max(12).optional(),
  customStarterSource: z.enum(['ai', 'fallback']).optional(),
  quickProducts: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        name: z.string().min(1).max(120),
        price: z.number().int().min(1).max(1000000000),
        stock: z.number().int().min(0).max(1000000),
        unit: z.enum(PRODUCT_UNITS)
      })
    )
    .max(5),
  stepIndex: z.number().int().min(0).max(2).optional(),
  workspaceIdempotencyKey: z.string().uuid().optional(),
  createdWorkspaceId: z.string().uuid().nullable().optional(),
  insertedQuickIds: z.array(z.string().max(80)).max(20).optional(),
  uploadedImportId: z.string().uuid().nullable().optional(),
  importIdempotencyKey: z.string().uuid().optional(),
  importFileName: z.string().max(120).nullable().optional(),
  needsImportReupload: z.boolean().optional()
})

export const seedStarterRequestSchema = z
  .object({
    excludeSkus: z.array(z.string().trim().min(1).max(40)).max(50).optional(),
    customItems: z.array(starterSeedProductSchema).min(1).max(12).optional()
  })
  .strict()

export const quickProductSchema = z.object({
  name: z.string().trim().min(2, 'Nama menu minimal 2 karakter.').max(120),
  price: z
    .string()
    .trim()
    .refine((value) => value !== '' && Number.isFinite(Number(value)) && Number(value) > 0, {
      message: 'Masukkan harga jual lebih dari 0.'
    }),
  stock: z
    .string()
    .trim()
    .refine((value) => value === '' || (Number.isFinite(Number(value)) && Number(value) >= 0), {
      message: 'Stok awal tidak boleh minus.'
    }),
  unit: z.enum(PRODUCT_UNITS)
})

const BLOCKED_NEXT_PREFIXES = [
  '/api',
  '/masuk',
  '/daftar',
  '/verifikasi-email',
  '/lupa-kata-sandi',
  '/atur-ulang-kata-sandi',
  '/ganti-kata-sandi',
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/change-password'
] as const

const MAX_NEXT_PATH_LENGTH = 512

function hasControlOrBackslash(raw: string): boolean {
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i)
    if (code <= 0x1f || code === 0x7f || code === 0x5c) {
      return true
    }
  }
  return false
}

export function resolveSafeNextPath(raw: string | null | undefined, fallback: string): string {
  if (
    !raw ||
    raw.length > MAX_NEXT_PATH_LENGTH ||
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    hasControlOrBackslash(raw)
  ) {
    return fallback
  }
  try {
    const parsed = new URL(raw, 'https://nadi.invalid')
    if (parsed.origin !== 'https://nadi.invalid' || !parsed.pathname.startsWith('/')) {
      return fallback
    }
    const blocked = BLOCKED_NEXT_PREFIXES.some(
      (prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`)
    )
    if (blocked) {
      return fallback
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}
