import 'server-only'
import { z } from 'zod'

const booleanFlagSchema = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true')

const singleEmailSchema = z.string().email()

function isValidEmailFrom(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.includes('<') && trimmed.endsWith('>')) {
    const openIndex = trimmed.indexOf('<')
    const displayName = trimmed.slice(0, openIndex).trim()
    const address = trimmed.slice(openIndex + 1, -1).trim()
    return displayName.length > 0 && singleEmailSchema.safeParse(address).success
  }
  return singleEmailSchema.safeParse(trimmed).success
}

function parseOriginList(raw: string): string[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0)
}

function isHttpOriginUrl(value: string): boolean {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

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
    CACHE_DRIVER: z.enum(['memory', 'cloudflare-kv']).default('memory'),
    CACHE_KEY_PREFIX: z.string().default('nadi:'),
    CACHE_MIN_TTL_SECONDS: z.coerce.number().int().min(1).default(60),
    CACHE_DEFAULT_TTL_SECONDS: z.coerce.number().int().min(1).default(300),
    CACHE_VERSION_TTL_SECONDS: z.coerce.number().int().min(1).default(86400),
    HEALTH_CACHE_PROBE_TTL_MS: z.coerce.number().int().min(1000).max(300000).default(15000),
    RATE_LIMIT_DRIVER: z
      .enum(['memory', 'cloudflare-d1', 'cloudflare-kv'])
      .default('cloudflare-d1'),
    RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
    RATE_LIMIT_STANDARD_HEADERS: z.enum(['draft-6', 'draft-7']).default('draft-6'),
    TRUST_PROXY_HEADERS: booleanFlagSchema,
    API_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(10000).default(60),
    AUTH_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(1000).default(10),
    AI_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(1000).default(10),
    TELEMETRY_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(1000).default(20),
    API_MAX_MUTATION_BODY_KB: z.coerce.number().int().min(64).max(4096).default(512),
    SECURITY_HSTS_MAX_AGE: z.coerce.number().int().min(0).default(31536000),
    BETTER_AUTH_SECRET: z.string().default(''),
    BETTER_AUTH_URL: z.string().default(''),
    DEV_ALLOWED_ORIGINS: z.string().default(''),
    AUTH_SESSION_EXPIRES_IN_SECONDS: z.coerce.number().int().min(300).max(2592000).default(604800),
    AUTH_SESSION_UPDATE_AGE_SECONDS: z.coerce.number().int().min(60).max(604800).default(86400),
    AUTH_OTP_EXPIRES_IN_SECONDS: z.coerce.number().int().min(60).max(3600).default(600),
    AUTH_OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(20).default(5),
    AUTH_EMAIL_VERIFICATION_EXPIRES_IN_SECONDS: z.coerce
      .number()
      .int()
      .min(300)
      .max(604800)
      .default(86400),
    AUTH_PASSWORD_RESET_EXPIRES_IN_SECONDS: z.coerce
      .number()
      .int()
      .min(300)
      .max(86400)
      .default(14400),
    MAX_WORKSPACES_PER_USER: z.coerce.number().int().min(1).max(100).default(10),
    TELEMETRY_RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(30),
    EMAIL_FROM: z
      .string()
      .trim()
      .min(1, 'EMAIL_FROM wajib diisi')
      .refine(isValidEmailFrom, {
        message: 'EMAIL_FROM harus berformat email@domain.tld atau Nama <email@domain.tld>'
      })
      .default('Nadi <noreply@nadi.local>'),
    EMAIL_SEND_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
    RESEND_API_KEY: z.string().default(''),
    CRON_SECRET: z.string().default(''),
    OPENROUTER_API_KEY: z.string().default(''),
    OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
    AI_MODEL_ID: z.string().trim().min(1).default('z-ai/glm-5.3:free'),
    AI_FALLBACK_MODEL_IDS: z.string().default(''),
    AI_WEB_SEARCH_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    AI_WEB_SEARCH_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(5000),
    TAVILY_API_KEY: z.string().default(''),
    AI_TEMPERATURE: z.coerce.number().min(0).max(2).default(0.2),
    AI_TOP_P: z.coerce.number().min(0).max(1).default(0.95),
    AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(20000),
    AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(256).max(16000).default(3000),
    AI_BATCH_OUTPUT_TOKENS: z.coerce.number().int().min(512).max(16000).default(4500),
    AI_PROPOSAL_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(72),
    AI_MAX_MODEL_RUNS_PER_DAY: z.coerce.number().int().min(1).max(100).default(6),
    AI_MAX_PRICE_CHANGE_PERCENT: z.coerce.number().int().min(1).max(100).default(20),
    AI_MAX_WORKFLOWS_PER_WORKSPACE: z.coerce.number().int().min(1).max(100).default(20),
    LLM_MAX_CONCURRENCY: z.coerce.number().int().min(1).max(200).default(15),
    LLM_RATE_LIMIT_COOLDOWN_SECONDS: z.coerce.number().int().min(1).max(3600).default(30)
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
    if (
      env.BETTER_AUTH_URL.trim().length > 0 &&
      !z.string().url().safeParse(env.BETTER_AUTH_URL.trim()).success
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['BETTER_AUTH_URL'],
        message: 'BETTER_AUTH_URL harus berupa URL valid'
      })
    }
    for (const entry of parseOriginList(env.DEV_ALLOWED_ORIGINS)) {
      if (!isHttpOriginUrl(entry)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['DEV_ALLOWED_ORIGINS'],
          message: 'Setiap entri DEV_ALLOWED_ORIGINS harus berupa URL http(s) yang valid'
        })
        break
      }
    }
    if (env.AUTH_SESSION_UPDATE_AGE_SECONDS > env.AUTH_SESSION_EXPIRES_IN_SECONDS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AUTH_SESSION_UPDATE_AGE_SECONDS'],
        message: 'AUTH_SESSION_UPDATE_AGE_SECONDS harus <= AUTH_SESSION_EXPIRES_IN_SECONDS'
      })
    }
    if (env.AI_BATCH_OUTPUT_TOKENS < env.AI_MAX_OUTPUT_TOKENS) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['AI_BATCH_OUTPUT_TOKENS'],
        message: 'AI_BATCH_OUTPUT_TOKENS harus >= AI_MAX_OUTPUT_TOKENS'
      })
    }
    if (env.NODE_ENV === 'production' && env.BETTER_AUTH_SECRET.trim().length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['BETTER_AUTH_SECRET'],
        message: 'BETTER_AUTH_SECRET minimal 32 karakter pada production'
      })
    }
    if (env.NODE_ENV === 'production' && env.RESEND_API_KEY.trim().length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['RESEND_API_KEY'],
        message: 'RESEND_API_KEY wajib diisi pada production'
      })
    }
  })

export type ServerEnv = z.infer<typeof serverEnvSchema>

let cachedServerEnv: ServerEnv | null = null
let bindingServerEnvCache = new WeakMap<object, ServerEnv>()

export function validateServerEnv(raw: Record<string, unknown>): ServerEnv {
  return serverEnvSchema.parse(raw)
}

export function resetServerEnvCache(): void {
  cachedServerEnv = null
  bindingServerEnvCache = new WeakMap<object, ServerEnv>()
}

export function getServerEnv(bindingOverrides?: Record<string, unknown>): ServerEnv {
  if (!bindingOverrides && cachedServerEnv) {
    return cachedServerEnv
  }
  if (bindingOverrides) {
    const cached = bindingServerEnvCache.get(bindingOverrides)
    if (cached) {
      return cached
    }
  }
  const merged: Record<string, unknown> = { ...process.env }
  if (bindingOverrides) {
    for (const [key, value] of Object.entries(bindingOverrides)) {
      if (value === undefined) continue
      if (value === '' && typeof merged[key] === 'string' && merged[key].trim().length > 0) {
        continue
      }
      merged[key] = value
    }
  }
  const parsed = validateServerEnv(merged)
  if (bindingOverrides) {
    bindingServerEnvCache.set(bindingOverrides, parsed)
  } else {
    cachedServerEnv = parsed
  }
  return parsed
}

export function resolveAllowedOrigins(env: ServerEnv, appUrl: string): Set<string> {
  const allowed = new Set<string>([new URL(appUrl).origin])
  const authUrl = env.BETTER_AUTH_URL.trim()
  if (authUrl) {
    allowed.add(new URL(authUrl).origin)
  }
  if (env.NODE_ENV !== 'production') {
    for (const entry of parseOriginList(env.DEV_ALLOWED_ORIGINS)) {
      if (isHttpOriginUrl(entry)) {
        allowed.add(new URL(entry).origin)
      }
    }
  }
  return allowed
}
