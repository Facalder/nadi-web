import { z } from 'zod'

const BYTES_PER_MIB = 1024 * 1024

export const publicEnvSchema = z
  .object({
    NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
    NEXT_PUBLIC_API_BASE_URL: z
      .string()
      .refine((v) => v.startsWith('/'), 'NEXT_PUBLIC_API_BASE_URL harus diawali /')
      .default('/api/v1'),
    NEXT_PUBLIC_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(25000),
    NEXT_PUBLIC_QUERY_STALE_TIME_MS: z.coerce.number().int().min(0).max(3600000).default(30000),
    NEXT_PUBLIC_QUERY_RETRY_COUNT: z.coerce.number().int().min(0).max(5).default(1),
    NEXT_PUBLIC_TRASH_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    NEXT_PUBLIC_OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().min(15).max(600).default(60),
    NEXT_PUBLIC_MAX_IMAGE_UPLOAD_MB: z.coerce.number().int().min(1).max(20).default(2),
    NEXT_PUBLIC_MAX_DOCUMENT_UPLOAD_MB: z.coerce.number().int().min(1).max(25).default(5),
    NEXT_PUBLIC_MAX_IMPORT_FILE_MB: z.coerce.number().int().min(1).max(25).default(5),
    NEXT_PUBLIC_PULSE_FAST_MS: z.coerce.number().int().min(3000).max(60000).default(10000),
    NEXT_PUBLIC_PULSE_NORMAL_MS: z.coerce.number().int().min(5000).max(300000).default(30000),
    NEXT_PUBLIC_PULSE_HIDDEN_MS: z.coerce.number().int().min(10000).max(600000).default(60000)
  })
  .superRefine((env, ctx) => {
    if (env.NEXT_PUBLIC_PULSE_FAST_MS > env.NEXT_PUBLIC_PULSE_NORMAL_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['NEXT_PUBLIC_PULSE_FAST_MS'],
        message: 'NEXT_PUBLIC_PULSE_FAST_MS harus <= NEXT_PUBLIC_PULSE_NORMAL_MS'
      })
    }
    if (env.NEXT_PUBLIC_PULSE_NORMAL_MS > env.NEXT_PUBLIC_PULSE_HIDDEN_MS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['NEXT_PUBLIC_PULSE_NORMAL_MS'],
        message: 'NEXT_PUBLIC_PULSE_NORMAL_MS harus <= NEXT_PUBLIC_PULSE_HIDDEN_MS'
      })
    }
  })

export type PublicEnv = z.infer<typeof publicEnvSchema>

let cachedPublicEnv: PublicEnv | null = null

export function parsePublicEnv(raw: Record<string, unknown>): PublicEnv {
  return publicEnvSchema.parse(raw)
}

export function resetPublicEnvCache(): void {
  cachedPublicEnv = null
}

export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) {
    return cachedPublicEnv
  }
  cachedPublicEnv = parsePublicEnv({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
    NEXT_PUBLIC_API_TIMEOUT_MS: process.env.NEXT_PUBLIC_API_TIMEOUT_MS,
    NEXT_PUBLIC_QUERY_STALE_TIME_MS: process.env.NEXT_PUBLIC_QUERY_STALE_TIME_MS,
    NEXT_PUBLIC_QUERY_RETRY_COUNT: process.env.NEXT_PUBLIC_QUERY_RETRY_COUNT,
    NEXT_PUBLIC_TRASH_RETENTION_DAYS: process.env.NEXT_PUBLIC_TRASH_RETENTION_DAYS,
    NEXT_PUBLIC_OTP_RESEND_COOLDOWN_SECONDS: process.env.NEXT_PUBLIC_OTP_RESEND_COOLDOWN_SECONDS,
    NEXT_PUBLIC_MAX_IMAGE_UPLOAD_MB: process.env.NEXT_PUBLIC_MAX_IMAGE_UPLOAD_MB,
    NEXT_PUBLIC_MAX_DOCUMENT_UPLOAD_MB: process.env.NEXT_PUBLIC_MAX_DOCUMENT_UPLOAD_MB,
    NEXT_PUBLIC_MAX_IMPORT_FILE_MB: process.env.NEXT_PUBLIC_MAX_IMPORT_FILE_MB,
    NEXT_PUBLIC_PULSE_FAST_MS: process.env.NEXT_PUBLIC_PULSE_FAST_MS,
    NEXT_PUBLIC_PULSE_NORMAL_MS: process.env.NEXT_PUBLIC_PULSE_NORMAL_MS,
    NEXT_PUBLIC_PULSE_HIDDEN_MS: process.env.NEXT_PUBLIC_PULSE_HIDDEN_MS
  })
  return cachedPublicEnv
}

export function mbToBytes(mb: number): number {
  return mb * BYTES_PER_MIB
}

export function formatDurationLabelId(seconds: number): string {
  if (seconds >= 3600 && seconds % 3600 === 0) {
    return `${seconds / 3600} jam`
  }
  if (seconds >= 60 && seconds % 60 === 0) {
    return `${seconds / 60} menit`
  }
  return `${seconds} detik`
}
