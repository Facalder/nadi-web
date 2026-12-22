import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireAuth,
  requirePlatformRole
} from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { APP_CONSTANTS } from '@/shared/constants'
import { BUSINESS_TYPES, WORKSPACE_STATUSES } from '@/shared/enums'
import {
  getPlatformSummary,
  getPlatformWorkspaceDetail,
  listPlatformWorkspaces,
  updatePlatformWorkspaceStatus
} from './admin.service'

const listWorkspacesQuerySchema = z.object({
  status: z.enum(WORKSPACE_STATUSES).optional(),
  businessType: z.enum(BUSINESS_TYPES).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})

const updateStatusSchema = z.object({
  status: z.enum(WORKSPACE_STATUSES),
  suspendedReason: z.string().trim().max(300).nullable().optional()
})

export function createAdminController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireAuth())
  app.use('*', requirePlatformRole('super_admin'))

  app.get('/summary', async (c) => {
    const result = await getPlatformSummary(getBindings(c))
    return jsonOk(c, result)
  })

  app.get(
    '/workspaces',
    zValidator('query', listWorkspacesQuerySchema, zodValidationHook),
    async (c) => {
      const result = await listPlatformWorkspaces(c.req.valid('query'), getBindings(c))
      return jsonOk(c, result)
    }
  )

  app.get('/workspaces/:workspaceId', async (c) => {
    const result = await getPlatformWorkspaceDetail(c.req.param('workspaceId'), getBindings(c))
    return jsonOk(c, result)
  })

  app.post(
    '/workspaces/:workspaceId/status',
    zValidator('json', updateStatusSchema, zodValidationHook),
    async (c) => {
      const result = await updatePlatformWorkspaceStatus(
        getActorOrThrow(c),
        c.req.param('workspaceId'),
        c.req.valid('json'),
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
      )
      return jsonOk(c, result)
    }
  )

  return app
}
