import 'server-only'
import pino, { type Logger } from 'pino'
import { getServerEnv } from '@/server/env'

const BASE_REDACT_PATHS = [
  'password',
  'secret',
  'token',
  'apiKey',
  'authorization',
  'cookie',
  'headers.authorization',
  'headers.cookie',
  '*.password',
  '*.token',
  '*.secret',
  '*.apiKey',
  '*.authorization',
  '*.cookie'
]

let cachedLogger: Logger | null = null

export function buildRedactPaths(extraPathsRaw: string): string[] {
  const extras = extraPathsRaw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
  return Array.from(new Set([...BASE_REDACT_PATHS, ...extras]))
}

export function getLogger(): Logger {
  if (cachedLogger) {
    return cachedLogger
  }

  const env = getServerEnv()
  const redactPaths = buildRedactPaths(env.LOG_REDACT_EXTRA_PATHS)

  cachedLogger = pino({
    name: env.APP_NAME,
    level: env.LOG_LEVEL,
    redact: {
      paths: redactPaths,
      censor: env.LOG_REDACT_CENSOR
    },
    browser: {
      asObject: true,
      write(obj) {
        console.log(JSON.stringify(obj))
      }
    }
  })

  return cachedLogger
}
