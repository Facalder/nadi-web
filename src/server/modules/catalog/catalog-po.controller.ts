import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireAnyWorkspacePermission,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import {
  createWorkspacePurchaseOrder,
  deleteWorkspacePurchaseOrder,
  getWorkspacePurchaseOrder,
  listWorkspacePurchaseOrders,
  transitionWorkspacePurchaseOrder
} from './catalog-po.service'

const listQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional()
})

const poIdParam = z.object({ poId: z.string().uuid('poId harus UUID valid') })

const receivePoQuerySchema = z.object({
  recordCashflow: z.enum(['true', 'false']).optional()
})

const createPoSchema = z
  .object({
    poNumber: z.string().trim().min(2).max(40).optional(),
    supplierId: z.string().uuid(),
    issueNow: z.boolean().optional(),
    expectedAt: z.string().trim().min(1).nullable().optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    items: z
      .array(
        z
          .object({
            productId: z.string().uuid(),
            qtyOrdered: z.number().int().min(1).max(100000),
            unitCostIdr: z.number().int().min(0).max(1000000000)
          })
          .strict()
      )
      .min(1)
      .max(100)
  })
  .strict()

export function mountCatalogPoRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/purchase-orders',
    requireWorkspacePermission('suppliers:read'),
    zValidator('query', listQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspacePurchaseOrders(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )
  router.get(
    '/purchase-orders/:poId',
    requireWorkspacePermission('suppliers:read'),
    zValidator('param', poIdParam, zodValidationHook),
    async (c) => {
      const { poId } = c.req.valid('param')
      return jsonOk(c, await getWorkspacePurchaseOrder(getActorOrThrow(c), poId, getBindings(c)))
    }
  )
  router.post(
    '/purchase-orders',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('json', createPoSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await createWorkspacePurchaseOrder(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.post(
    '/purchase-orders/:poId/issue',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('param', poIdParam, zodValidationHook),
    async (c) => {
      const { poId } = c.req.valid('param')
      return jsonOk(
        c,
        await transitionWorkspacePurchaseOrder(
          getActorOrThrow(c),
          poId,
          'issue',
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )
  router.post(
    '/purchase-orders/:poId/receive',
    requireAnyWorkspacePermission(['suppliers:manage', 'stock:operate']),
    zValidator('param', poIdParam, zodValidationHook),
    zValidator('query', receivePoQuerySchema, zodValidationHook),
    async (c) => {
      const { poId } = c.req.valid('param')
      const { recordCashflow } = c.req.valid('query')
      return jsonOk(
        c,
        await transitionWorkspacePurchaseOrder(
          getActorOrThrow(c),
          poId,
          'receive',
          getBindings(c),
          c.get('requestId'),
          { recordCashflow: recordCashflow !== 'false' }
        )
      )
    }
  )
  router.post(
    '/purchase-orders/:poId/cancel',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('param', poIdParam, zodValidationHook),
    async (c) => {
      const { poId } = c.req.valid('param')
      return jsonOk(
        c,
        await transitionWorkspacePurchaseOrder(
          getActorOrThrow(c),
          poId,
          'cancel',
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )
  router.delete(
    '/purchase-orders/:poId',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('param', poIdParam, zodValidationHook),
    async (c) => {
      const { poId } = c.req.valid('param')
      return jsonOk(
        c,
        await deleteWorkspacePurchaseOrder(
          getActorOrThrow(c),
          poId,
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )
}
