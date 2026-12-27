import 'server-only'
import { zValidator } from '@hono/zod-validator'
import type { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireAnyWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { adjustWorkspaceProductStock, listWorkspaceStockMovements } from './catalog-stock.service'

const productIdParam = z.object({
  productId: z.string().uuid('productId harus berupa UUID valid')
})
const listMovementsQuery = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})
const adjustStockSchema = z
  .object({
    qtyDelta: z.number().int().min(-1000000).max(1000000),
    reason: z.string().trim().max(240).optional()
  })
  .strict()

export function mountCatalogStockRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/products/:productId/stock-movements',
    requireAnyWorkspacePermission(['products:manage', 'stock:operate']),
    zValidator('param', productIdParam, zodValidationHook),
    zValidator('query', listMovementsQuery, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceStockMovements(
          getActorOrThrow(c),
          c.req.valid('param').productId,
          c.req.valid('query'),
          getBindings(c)
        )
      )
  )
  router.post(
    '/products/:productId/stock-adjust',
    requireAnyWorkspacePermission(['products:manage', 'stock:operate']),
    zValidator('param', productIdParam, zodValidationHook),
    zValidator('json', adjustStockSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await adjustWorkspaceProductStock(
          getActorOrThrow(c),
          c.req.valid('param').productId,
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
}
