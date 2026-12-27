import 'server-only'
import { zValidator } from '@hono/zod-validator'
import type { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { optionGroupFormSchema } from '@/shared/menu-options'
import {
  createWorkspaceOptionGroup,
  deleteWorkspaceOptionGroup,
  listWorkspaceOptionGroups,
  updateWorkspaceOptionGroup
} from './catalog-option.service'

const groupIdParam = z.object({ groupId: z.string().uuid('groupId harus UUID valid') })

export function mountCatalogOptionRoutes(router: Hono<AppEnv>): void {
  router.get('/option-groups', requireWorkspacePermission('products:read'), async (c) =>
    jsonOk(c, await listWorkspaceOptionGroups(getActorOrThrow(c), getBindings(c)))
  )
  router.post(
    '/option-groups',
    requireWorkspacePermission('products:manage'),
    zValidator('json', optionGroupFormSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await createWorkspaceOptionGroup(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.put(
    '/option-groups/:groupId',
    requireWorkspacePermission('products:manage'),
    zValidator('param', groupIdParam, zodValidationHook),
    zValidator('json', optionGroupFormSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await updateWorkspaceOptionGroup(
          getActorOrThrow(c),
          c.req.valid('param').groupId,
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.delete(
    '/option-groups/:groupId',
    requireWorkspacePermission('products:manage'),
    zValidator('param', groupIdParam, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await deleteWorkspaceOptionGroup(
          getActorOrThrow(c),
          c.req.valid('param').groupId,
          getBindings(c),
          c.get('requestId')
        )
      )
  )
}
