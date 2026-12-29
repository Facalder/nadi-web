import 'server-only'
import type { ErrorHandler } from 'hono'
import { toAppError } from '@/server/api/errors'
import { jsonFail } from '@/server/api/response'
import { getLogger } from '@/server/logging/logger'
import { recordSystemErrorSafe } from '@/server/modules/platform/platform-telemetry.service'
import type { AppEnv } from '../types'

const IGNORED_ERROR_TELEMETRY_CODES = new Set(['MAINTENANCE_MODE', 'MAINTENANCE_READ_ONLY'])

export const globalErrorHandler: ErrorHandler<AppEnv> = (err, c) => {
  const appError = toAppError(err)
  const logger = getLogger()
  const logPayload = {
    requestId: c.get('requestId'),
    code: appError.code,
    statusCode: appError.statusCode,
    path: c.req.path,
    method: c.req.method
  }

  if (appError.statusCode >= 500) {
    logger.error({ ...logPayload, err })
    if (!IGNORED_ERROR_TELEMETRY_CODES.has(appError.code)) {
      const recordPromise = recordSystemErrorSafe(c.get('bindings') ?? c.env ?? {}, {
        source: 'server_api',
        code: appError.code,
        statusCode: appError.statusCode,
        routePattern: c.req.path,
        method: c.req.method,
        requestId: c.get('requestId') ?? null
      })
      try {
        c.executionCtx.waitUntil(recordPromise)
      } catch {
        void recordPromise
      }
    }
  } else {
    logger.warn(logPayload)
  }

  return jsonFail(c, {
    status: appError.statusCode,
    code: appError.code,
    message: appError.message,
    issues: appError.issues
  })
}
