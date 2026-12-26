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
import { globalSearchQuerySchema } from '@/shared/search-query'
import { searchPlatform } from './admin-search.service'
import {
  getPlatformSummary,
  getPlatformWorkspaceDetail,
  listPlatformWorkspaces,
  updatePlatformWorkspaceStatus
} from './admin.service'

const listWorkspacesQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  status: z.enum(WORKSPACE_STATUSES).optional(),
  businessType: z.enum(BUSINESS_TYPES).optional(),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})

const workspaceIdParamSchema = z.object({
  workspaceId: z.string().uuid('workspaceId harus berupa UUID valid')
})

const updateStatusSchema = z
  .object({
    status: z.enum(WORKSPACE_STATUSES),
    suspendedReason: z.string().trim().max(300).nullable().optional()
  })
  .strict()

export function createAdminController() {
  const app = new Hono<AppEnv>()

  app.use('*', requireAuth())
  app.use('*', requirePlatformRole('super_admin'))

  app.get('/summary', async (c) => {
    const result = await getPlatformSummary(getBindings(c))
    return jsonOk(c, result)
  })

  app.get('/search', zValidator('query', globalSearchQuerySchema, zodValidationHook), async (c) => {
    const result = await searchPlatform(c.req.valid('query'), getBindings(c))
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

  app.get(
    '/workspaces/:workspaceId',
    zValidator('param', workspaceIdParamSchema, zodValidationHook),
    async (c) => {
      const { workspaceId } = c.req.valid('param')
      const result = await getPlatformWorkspaceDetail(workspaceId, getBindings(c))
      return jsonOk(c, result)
    }
  )

  app.post(
    '/workspaces/:workspaceId/status',
    zValidator('param', workspaceIdParamSchema, zodValidationHook),
    zValidator('json', updateStatusSchema, zodValidationHook),
    async (c) => {
      const { workspaceId } = c.req.valid('param')
      const result = await updatePlatformWorkspaceStatus(
        getActorOrThrow(c),
        workspaceId,
        c.req.valid('json'),
        getBindings(c),
        c.req.header(APP_CONSTANTS.REQUEST_ID_HEADER)
      )
      return jsonOk(c, result)
    }
  )

  return app
}
