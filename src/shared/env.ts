import { z } from 'zod'

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),
  NEXT_PUBLIC_API_BASE_URL: z
    .string()
    .refine((v) => v.startsWith('/'), 'NEXT_PUBLIC_API_BASE_URL harus diawali /')
    .default('/api/v1'),
  NEXT_PUBLIC_API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(25000),
  NEXT_PUBLIC_QUERY_STALE_TIME_MS: z.coerce.number().int().min(0).max(3600000).default(30000),
  NEXT_PUBLIC_QUERY_RETRY_COUNT: z.coerce.number().int().min(0).max(5).default(1)
})

export type PublicEnv = z.infer<typeof publicEnvSchema>

let cachedPublicEnv: PublicEnv | null = null

export function parsePublicEnv(raw: Record<string, unknown>): PublicEnv {
  return publicEnvSchema.parse(raw)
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
    NEXT_PUBLIC_QUERY_RETRY_COUNT: process.env.NEXT_PUBLIC_QUERY_RETRY_COUNT
  })
  return cachedPublicEnv
}
