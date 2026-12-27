import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import {
  getActorOrThrow,
  getBindings,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { promoBatchActionSchema, supplierBatchActionSchema } from '@/shared/batch-schemas'
import { PROMO_TYPES } from '@/shared/enums'
import { runPromosBatchAction, runSuppliersBatchAction } from './catalog-batch.service'
import { mountCatalogPoRoutes } from './catalog-po.controller'
import {
  createWorkspacePromo,
  deleteWorkspacePromo,
  listWorkspacePromos,
  updateWorkspacePromo
} from './catalog-promo.service'
import {
  createWorkspaceSupplier,
  deleteWorkspaceSupplier,
  listWorkspaceSuppliers,
  updateWorkspaceSupplier
} from './catalog-supplier.service'

const listQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  q: z.string().trim().max(80).optional(),
  archived: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional()
})

const supplierIdParam = z.object({ supplierId: z.string().uuid('supplierId harus UUID valid') })
const promoIdParam = z.object({ promoId: z.string().uuid('promoId harus UUID valid') })

const createSupplierSchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    contactName: z.string().trim().max(120).nullable().optional(),
    phone: z.string().trim().max(30).nullable().optional(),
    email: z.string().trim().email().max(120).nullable().optional(),
    leadTimeDays: z.number().int().min(0).max(365).optional(),
    notes: z.string().trim().max(500).nullable().optional(),
    address: z.string().trim().max(200).nullable().optional()
  })
  .strict()

const updateSupplierSchema = createSupplierSchema.partial().strict()

const promoItemSchema = z
  .object({
    productId: z.string().uuid(),
    requiredQty: z.number().int().min(1).max(1000)
  })
  .strict()

const createPromoSchema = z
  .object({
    code: z.string().trim().min(2).max(40).optional(),
    name: z.string().trim().min(2).max(120),
    promoType: z.enum(PROMO_TYPES),
    discountValue: z.number().int().min(1).max(100000000),
    minPurchaseIdr: z.number().int().min(0).max(1000000000).optional(),
    startsAt: z.string().trim().min(1),
    endsAt: z.string().trim().min(1),
    isActive: z.boolean().optional(),
    items: z.array(promoItemSchema).max(50).optional()
  })
  .strict()

const updatePromoSchema = createPromoSchema.partial().strict()

function mountSupplierRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/suppliers',
    requireWorkspacePermission('suppliers:read'),
    zValidator('query', listQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceSuppliers(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )
  router.post(
    '/suppliers/batch',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('json', supplierBatchActionSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await runSuppliersBatchAction(getActorOrThrow(c), c.req.valid('json'), getBindings(c))
      )
  )
  router.post(
    '/suppliers',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('json', createSupplierSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await createWorkspaceSupplier(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.patch(
    '/suppliers/:supplierId',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('param', supplierIdParam, zodValidationHook),
    zValidator('json', updateSupplierSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await updateWorkspaceSupplier(
          getActorOrThrow(c),
          c.req.valid('param').supplierId,
          c.req.valid('json'),
          getBindings(c)
        )
      )
  )
  router.delete(
    '/suppliers/:supplierId',
    requireWorkspacePermission('suppliers:manage'),
    zValidator('param', supplierIdParam, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await deleteWorkspaceSupplier(
          getActorOrThrow(c),
          c.req.valid('param').supplierId,
          getBindings(c),
          c.get('requestId')
        )
      )
  )
}

function mountPromoRoutes(router: Hono<AppEnv>): void {
  router.get(
    '/promos',
    requireWorkspacePermission('promos:read'),
    zValidator('query', listQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(c, await listWorkspacePromos(getActorOrThrow(c), c.req.valid('query'), getBindings(c)))
  )
  router.post(
    '/promos/batch',
    requireWorkspacePermission('promos:manage'),
    zValidator('json', promoBatchActionSchema, zodValidationHook),
    async (c) =>
      jsonOk(c, await runPromosBatchAction(getActorOrThrow(c), c.req.valid('json'), getBindings(c)))
  )
  router.post(
    '/promos',
    requireWorkspacePermission('promos:manage'),
    zValidator('json', createPromoSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await createWorkspacePromo(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )
  router.patch(
    '/promos/:promoId',
    requireWorkspacePermission('promos:manage'),
    zValidator('param', promoIdParam, zodValidationHook),
    zValidator('json', updatePromoSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await updateWorkspacePromo(
          getActorOrThrow(c),
          c.req.valid('param').promoId,
          c.req.valid('json'),
          getBindings(c)
        )
      )
  )
  router.delete(
    '/promos/:promoId',
    requireWorkspacePermission('promos:manage'),
    zValidator('param', promoIdParam, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await deleteWorkspacePromo(
          getActorOrThrow(c),
          c.req.valid('param').promoId,
          getBindings(c),
          c.get('requestId')
        )
      )
  )
}

export function mountCatalogOpsRoutes(router: Hono<AppEnv>): void {
  mountSupplierRoutes(router)
  mountPromoRoutes(router)
  mountCatalogPoRoutes(router)
}
