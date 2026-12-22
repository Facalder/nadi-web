import 'server-only'
import type { ErrorHandler } from 'hono'
import { toAppError } from '@/server/api/errors'
import { jsonFail } from '@/server/api/response'
import { getLogger } from '@/server/logging/logger'
import type { AppEnv } from '../types'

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
