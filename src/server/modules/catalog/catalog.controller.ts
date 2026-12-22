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
import { PRODUCT_ITEM_TYPES, PRODUCT_UNITS } from '@/shared/enums'
import { mountCatalogOpsRoutes } from './catalog-ops.controller'
import { seedStarterCatalogTemplates } from './catalog-starter.service'
import {
  adjustWorkspaceProductStock,
  createWorkspaceProduct,
  deleteWorkspaceProduct,
  getWorkspaceProduct,
  listWorkspaceProducts,
  updateWorkspaceProduct
} from './catalog.service'

const productIdParam = z.object({
  productId: z.string().uuid('productId harus berupa UUID valid')
})

const listProductsQuerySchema = z.object({
  cursor: z.string().trim().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  itemType: z.enum(PRODUCT_ITEM_TYPES).optional(),
  activeOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional()
})

const ingredientSchema = z
  .object({
    ingredientId: z.string().uuid(),
    qtyRequired: z.number().int().min(1).max(100000)
  })
  .strict()

const createProductSchema = z
  .object({
    sku: z.string().trim().max(40).nullable().optional(),
    name: z.string().trim().min(2, 'Nama produk minimal 2 karakter').max(120),
    category: z.string().trim().min(1).max(60).optional(),
    itemType: z.enum(PRODUCT_ITEM_TYPES).optional(),
    unit: z.enum(PRODUCT_UNITS).optional(),
    requiresKitchen: z.boolean().optional(),
    sellPriceIdr: z.number().int().min(0).max(1000000000),
    costPriceIdr: z.number().int().min(0).max(1000000000).optional(),
    stockQty: z.number().int().min(-1000000).max(1000000).optional(),
    minStockThreshold: z.number().int().min(0).max(1000000).optional(),
    maxStockThreshold: z.number().int().min(0).max(1000000).nullable().optional(),
    isActive: z.boolean().optional(),
    ingredients: z.array(ingredientSchema).max(30).optional()
  })
  .strict()

const updateProductSchema = createProductSchema.omit({ stockQty: true }).partial().strict()

const adjustStockSchema = z
  .object({
    qtyDelta: z.number().int().min(-1000000).max(1000000),
    reason: z.string().trim().max(240).optional()
  })
  .strict()

export function createCatalogController() {
  const router = new Hono<AppEnv>()

  router.get(
    '/products',
    requireWorkspacePermission('products:read'),
    zValidator('query', listProductsQuerySchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await listWorkspaceProducts(getActorOrThrow(c), c.req.valid('query'), getBindings(c))
      )
  )

  router.post('/products/seed-starter', requireWorkspacePermission('products:manage'), async (c) =>
    jsonCreated(c, await seedStarterCatalogTemplates(getActorOrThrow(c), getBindings(c)))
  )

  router.get(
    '/products/:productId',
    requireWorkspacePermission('products:read'),
    zValidator('param', productIdParam, zodValidationHook),
    async (c) => {
      const { productId } = c.req.valid('param')
      return jsonOk(c, await getWorkspaceProduct(getActorOrThrow(c), productId, getBindings(c)))
    }
  )

  router.post(
    '/products',
    requireWorkspacePermission('products:manage'),
    zValidator('json', createProductSchema, zodValidationHook),
    async (c) =>
      jsonCreated(
        c,
        await createWorkspaceProduct(
          getActorOrThrow(c),
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
  )

  router.patch(
    '/products/:productId',
    requireWorkspacePermission('products:manage'),
    zValidator('param', productIdParam, zodValidationHook),
    zValidator('json', updateProductSchema, zodValidationHook),
    async (c) => {
      const { productId } = c.req.valid('param')
      return jsonOk(
        c,
        await updateWorkspaceProduct(
          getActorOrThrow(c),
          productId,
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )

  router.post(
    '/products/:productId/stock-adjust',
    requireWorkspacePermission('products:manage'),
    zValidator('param', productIdParam, zodValidationHook),
    zValidator('json', adjustStockSchema, zodValidationHook),
    async (c) => {
      const { productId } = c.req.valid('param')
      return jsonOk(
        c,
        await adjustWorkspaceProductStock(
          getActorOrThrow(c),
          productId,
          c.req.valid('json'),
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )

  router.delete(
    '/products/:productId',
    requireWorkspacePermission('products:manage'),
    zValidator('param', productIdParam, zodValidationHook),
    async (c) => {
      const { productId } = c.req.valid('param')
      return jsonOk(
        c,
        await deleteWorkspaceProduct(
          getActorOrThrow(c),
          productId,
          getBindings(c),
          c.get('requestId')
        )
      )
    }
  )

  mountCatalogOpsRoutes(router)
  return router
}
