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
import { categoryFormSchema } from '@/shared/catalog-schemas'
import {
  createWorkspaceCategory,
  deleteWorkspaceCategory,
  listWorkspaceCategories,
  renameWorkspaceCategory,
  reorderWorkspaceCategories
} from './catalog-category.service'

const categoryIdParam = z.object({ categoryId: z.string().uuid('categoryId harus UUID valid') })
const reorderSchema = z.object({ categoryIds: z.array(z.string().uuid()).min(1).max(500) }).strict()

export function mountCatalogCategoryRoutes(router: Hono<AppEnv>): void {
  router.get('/categories', requireWorkspacePermission('products:read'), async (c) =>
    jsonOk(c, await listWorkspaceCategories(getActorOrThrow(c), getBindings(c)))
  )
  router.post(
    '/categories',
    requireWorkspacePermission('products:manage'),
    zValidator('json', categoryFormSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await createWorkspaceCategory(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.put(
    '/categories/order',
    requireWorkspacePermission('products:manage'),
    zValidator('json', reorderSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await reorderWorkspaceCategories(
          getActorOrThrow(c),
          c.req.valid('json').categoryIds,
          getBindings(c)
        )
      )
  )
  router.patch(
    '/categories/:categoryId',
    requireWorkspacePermission('products:manage'),
    zValidator('param', categoryIdParam, zodValidationHook),
    zValidator('json', categoryFormSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await renameWorkspaceCategory(
          getActorOrThrow(c),
          c.req.valid('param').categoryId,
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.delete(
    '/categories/:categoryId',
    requireWorkspacePermission('products:manage'),
    zValidator('param', categoryIdParam, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await deleteWorkspaceCategory(
          getActorOrThrow(c),
          c.req.valid('param').categoryId,
          getBindings(c),
          c.get('requestId')
        )
      )
  )
}
