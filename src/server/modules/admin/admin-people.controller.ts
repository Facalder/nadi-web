import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireAuth,
  requirePlatformRole
} from '@/server/api/middleware/auth'
import { authRateLimitMiddleware } from '@/server/api/middleware/rate-limit'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { updateAccountAccess } from '@/server/modules/auth/auth-bans.service'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  adminUserIdParamSchema,
  listAdminAuditQuerySchema,
  listAdminUsersQuerySchema,
  updateUserAccessSchema
} from '@/shared/monitoring-schemas'
import { listPlatformAudit, listPlatformUsers } from './admin-people.service'

export function createAdminUsersController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireAuth())
  app.use('*', requirePlatformRole('super_admin'))

  app.get('/', zValidator('query', listAdminUsersQuerySchema, zodValidationHook), async (c) =>
    jsonOk(c, await listPlatformUsers(c.req.valid('query'), getBindings(c)))
  )

  app.post(
    '/:userId/access',
    authRateLimitMiddleware(),
    zValidator('param', adminUserIdParamSchema, zodValidationHook),
    zValidator('json', updateUserAccessSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await updateAccountAccess(
          getActorOrThrow(c),
          c.req.valid('param').userId,
          c.req.valid('json'),
          getBindings(c),
          c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER) ?? c.get('requestId')
        )
      )
  )

  return app
}

export function createAdminAuditController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireAuth())
  app.use('*', requirePlatformRole('super_admin'))

  app.get('/', zValidator('query', listAdminAuditQuerySchema, zodValidationHook), async (c) =>
    jsonOk(c, await listPlatformAudit(c.req.valid('query'), getBindings(c)))
  )

  return app
}
