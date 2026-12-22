import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireVerifiedEmail,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { TRASH_ENTITY_TYPES } from '@/shared/enums'
import {
  listWorkspaceTrash,
  purgeWorkspaceExpiredTrash,
  purgeWorkspaceTrashItem,
  restoreWorkspaceTrashItem
} from './trash.service'

const trashIdParamSchema = z.object({
  trashId: z.string().uuid('trashId harus berupa UUID valid')
})

const listTrashQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  entityType: z.enum(TRASH_ENTITY_TYPES).optional()
})

export function createTrashController() {
  const router = new Hono<AppEnv>()

  router.get(
    '/',
    requireWorkspacePermission('trash:manage'),
    zValidator('query', listTrashQuerySchema, zodValidationHook),
    async (c) => {
      const data = await listWorkspaceTrash(
        getActorOrThrow(c),
        c.req.valid('query'),
        getBindings(c)
      )
      return jsonOk(c, data)
    }
  )

  router.post(
    '/:trashId/restore',
    requireVerifiedEmail(),
    requireWorkspacePermission('trash:manage'),
    zValidator('param', trashIdParamSchema, zodValidationHook),
    async (c) => {
      const { trashId } = c.req.valid('param')
      const data = await restoreWorkspaceTrashItem(
        getActorOrThrow(c),
        trashId,
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, data)
    }
  )

  router.delete(
    '/:trashId',
    requireVerifiedEmail(),
    requireWorkspacePermission('trash:manage'),
    zValidator('param', trashIdParamSchema, zodValidationHook),
    async (c) => {
      const { trashId } = c.req.valid('param')
      const data = await purgeWorkspaceTrashItem(
        getActorOrThrow(c),
        trashId,
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, data)
    }
  )

  router.post(
    '/purge-expired',
    requireVerifiedEmail(),
    requireWorkspacePermission('trash:manage'),
    async (c) => {
      const data = await purgeWorkspaceExpiredTrash(
        getActorOrThrow(c),
        getBindings(c),
        c.get('requestId')
      )
      return jsonOk(c, data)
    }
  )

  return router
}
