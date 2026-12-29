import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import { getBindings } from '@/server/api/middleware/auth'
import { telemetryRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { clientErrorReportSchema } from '@/shared/platform-schemas'
import { reportClientError } from './platform-telemetry.service'

export function createTelemetryController() {
  const router = new Hono<AppEnv>()

  router.post(
    '/client-error',
    telemetryRateLimitMiddleware(),
    zValidator('json', clientErrorReportSchema, zodValidationHook),
    async (c) => {
      const result = await reportClientError(
        c.req.valid('json'),
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, result, 202)
    }
  )

  return router
}
