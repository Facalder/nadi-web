import 'server-only'
import type { Context, Env, MiddlewareHandler } from 'hono'
import type { Hook } from '@hono/zod-validator'
import { TimeoutError, ValidationError } from './errors'
import type { AppEnv } from './types'

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label = 'Operasi'
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new TimeoutError(`${label} melebihi batas waktu ${timeoutMs}ms`))
        }, timeoutMs)
      })
    ])
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer)
    }
  }
}

export function asyncHandler(
  handler: (c: Context<AppEnv>) => Promise<Response>
): MiddlewareHandler<AppEnv> {
  return async (c) => handler(c)
}

export function zodValidationHook<T, E extends Env, P extends string>(
  result: Parameters<Hook<T, E, P>>[0]
): void {
  if (!result.success) {
    throw new ValidationError(
      'Validasi input gagal',
      result.error.issues.map((issue) => ({
        path: issue.path.map(String).join('.') || 'root',
        message: issue.message
      }))
    )
  }
}
