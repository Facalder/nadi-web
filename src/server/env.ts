import 'server-only'
import { z } from 'zod'

const booleanFlagSchema = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true')

export const serverEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_NAME: z.string().trim().min(1, 'APP_NAME wajib diisi'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    LOG_REDACT_CENSOR: z.string().min(1).default('[REDACTED]'),
    LOG_REDACT_EXTRA_PATHS: z.string().default(''),
    DB_DEFAULT_PAGE_LIMIT: z.coerce.number().int().min(1).max(200).default(20),
    DB_MAX_PAGE_LIMIT: z.coerce.number().int().min(1).max(500).default(100),
    DB_SLOW_QUERY_THRESHOLD_MS: z.coerce.number().int().min(10).max(30000).default(200),
    CACHE_DRIVER: z.enum(['memory', 'cloudflare-kv']).default('memory'),
    CACHE_KEY_PREFIX: z.string().default('nadi:'),
    CACHE_MIN_TTL_SECONDS: z.coerce.number().int().min(1).default(60),
    CACHE_DEFAULT_TTL_SECONDS: z.coerce.number().int().min(1).default(300),
    CACHE_VERSION_TTL_SECONDS: z.coerce.number().int().min(1).default(86400),
    HEALTH_CACHE_PROBE_TTL_MS: z.coerce.number().int().min(1000).max(300000).default(15000),
    RATE_LIMIT_DRIVER: z.enum(['memory']).default('memory'),
    RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
    RATE_LIMIT_STANDARD_HEADERS: z.enum(['draft-6', 'draft-7']).default('draft-6'),
    TRUST_PROXY_HEADERS: booleanFlagSchema,
    API_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(10000).default(60),
    SECURITY_HSTS_MAX_AGE: z.coerce.number().int().min(0).default(31536000),
    AI_GATEWAY_API_KEY: z.string().default(''),
    AI_GATEWAY_BASE_URL: z.string().url().default('https://ai-gateway.vercel.sh/v1/ai'),
    AI_MODEL_ID: z.string().trim().min(1).default('openai/gpt-4o-mini'),
    AI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.2),
    AI_TOP_P: z.coerce.number().min(0).max(1).default(0.95),
    AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000),
    LLM_MAX_CONCURRENCY: z.coerce.number().int().min(1).max(200).default(15),
    LLM_RATE_LIMIT_COOLDOWN_SECONDS: z.coerce.number().int().min(1).max(3600).default(30),
    AI_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(1000).default(10)
  })
  .superRefine((env, ctx) => {
    if (env.DB_DEFAULT_PAGE_LIMIT > env.DB_MAX_PAGE_LIMIT) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['DB_DEFAULT_PAGE_LIMIT'],
        message: 'DB_DEFAULT_PAGE_LIMIT tidak boleh melebihi DB_MAX_PAGE_LIMIT'
      })
    }
    if (env.CACHE_DEFAULT_TTL_SECONDS < env.CACHE_MIN_TTL_SECONDS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CACHE_DEFAULT_TTL_SECONDS'],
        message: 'CACHE_DEFAULT_TTL_SECONDS harus >= CACHE_MIN_TTL_SECONDS'
      })
    }
    if (env.CACHE_VERSION_TTL_SECONDS < env.CACHE_DEFAULT_TTL_SECONDS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CACHE_VERSION_TTL_SECONDS'],
        message: 'CACHE_VERSION_TTL_SECONDS harus >= CACHE_DEFAULT_TTL_SECONDS'
      })
    }
  })

export type ServerEnv = z.infer<typeof serverEnvSchema>

let cachedServerEnv: ServerEnv | null = null

export function validateServerEnv(raw: Record<string, unknown>): ServerEnv {
  return serverEnvSchema.parse(raw)
}

export function resetServerEnvCache(): void {
  cachedServerEnv = null
}

export function getServerEnv(bindingOverrides?: Record<string, unknown>): ServerEnv {
  if (!bindingOverrides && cachedServerEnv) {
    return cachedServerEnv
  }
  const merged: Record<string, unknown> = {
    ...process.env,
    ...(bindingOverrides ?? {})
  }
  const parsed = validateServerEnv(merged)
  if (!bindingOverrides) {
    cachedServerEnv = parsed
  }
  return parsed
}
