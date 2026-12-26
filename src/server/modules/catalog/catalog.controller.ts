import 'server-only'
import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import { zodValidationHook } from '@/server/api/async-handler'
import { BadRequestError } from '@/server/api/errors'
import { parseIdempotencyKeyHeader } from '@/server/api/module-helpers'
import {
  getActorOrThrow,
  getBindings,
  requireWorkspacePermission
} from '@/server/api/middleware/auth'
import { jsonCreated, jsonOk } from '@/server/api/response'
import type { AppEnv } from '@/server/api/types'
import { PRODUCT_ITEM_TYPES, PRODUCT_UNITS } from '@/shared/enums'
import { seedStarterRequestSchema } from '@/shared/auth-schemas'
import { productBatchActionSchema } from '@/shared/batch-schemas'
import { runProductsBatchAction } from './catalog-batch.service'
import { getWorkspaceProductImage, uploadWorkspaceProductImage } from './catalog-media.service'
import { mountCatalogCategoryRoutes } from './catalog-category.controller'
import { mountCatalogOpsRoutes } from './catalog-ops.controller'
import { mountCatalogOptionRoutes } from './catalog-option.controller'
import { mountCatalogStockRoutes } from './catalog-stock.controller'
import { seedStarterCatalogTemplates } from './catalog-starter.service'
import {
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
  q: z.string().trim().max(80).optional(),
  category: z.string().trim().min(1).max(60).optional(),
  itemType: z.enum(PRODUCT_ITEM_TYPES).optional(),
  activeOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  lowStockOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  archived: z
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

const SAFE_IMAGE_URL = /^(https:\/\/.+|\/api\/v1\/catalog\/media\/[0-9a-f-]{36}\.(jpg|png|webp))$/

const createProductSchema = z
  .object({
    sku: z.string().trim().max(40).nullable().optional(),
    name: z.string().trim().min(2, 'Nama produk minimal 2 karakter').max(120),
    category: z.string().trim().min(1).max(60).optional(),
    imageUrl: z
      .string()
      .trim()
      .max(500)
      .refine((v) => v === '' || SAFE_IMAGE_URL.test(v), {
        message: 'URL gambar harus berupa HTTPS atau hasil unggahan toko.'
      })
      .nullable()
      .optional(),
    itemType: z.enum(PRODUCT_ITEM_TYPES).optional(),
    unit: z.enum(PRODUCT_UNITS).optional(),
    requiresKitchen: z.boolean().optional(),
    sellPriceIdr: z.number().int().min(0).max(1000000000),
    costPriceIdr: z.number().int().min(0).max(1000000000).optional(),
    stockQty: z.number().int().min(-1000000).max(1000000).optional(),
    minStockThreshold: z.number().int().min(0).max(1000000).optional(),
    maxStockThreshold: z.number().int().min(0).max(1000000).nullable().optional(),
    isActive: z.boolean().optional(),
    ingredients: z.array(ingredientSchema).max(30).optional(),
    optionGroupIds: z.array(z.string().uuid()).max(20).optional()
  })
  .strict()

const updateProductSchema = createProductSchema.omit({ stockQty: true }).partial().strict()

function parseSeedStarterBody(raw: string): { excludeSkus?: string[] } {
  const trimmed = raw.trim()
  let payload: unknown = {}
  if (trimmed.length > 0) {
    try {
      payload = JSON.parse(trimmed)
    } catch {
      throw new BadRequestError('Body JSON tidak valid', 'MALFORMED_JSON')
    }
  }
  const parsed = seedStarterRequestSchema.safeParse(payload)
  if (!parsed.success) {
    zodValidationHook({ success: false, error: parsed.error, data: undefined, target: 'json' })
    return {}
  }
  return parsed.data
}

function mountProductImageRoutes(router: Hono<AppEnv>): void {
  router.post(
    '/products/batch',
    requireWorkspacePermission('products:manage'),
    zValidator('json', productBatchActionSchema, zodValidationHook),
    async (c) =>
      jsonOk(
        c,
        await runProductsBatchAction(getActorOrThrow(c), c.req.valid('json'), getBindings(c))
      )
  )
  router.post('/products/image', requireWorkspacePermission('products:manage'), async (c) => {
    const form = await c.req.formData()
    const file = form.get('file')
    if (!(file instanceof File)) {
      throw new BadRequestError('Berkas gambar wajib dipilih')
    }
    return jsonCreated(
      c,
      await uploadWorkspaceProductImage(getActorOrThrow(c), file, getBindings(c))
    )
  })

  router.get('/media/:filename', requireWorkspacePermission('products:read'), async (c) => {
    const filename = c.req.param('filename')
    const media = await getWorkspaceProductImage(getActorOrThrow(c), filename, getBindings(c))
    return new Response(media.body, {
      status: 200,
      headers: {
        'content-type': media.contentType,
        'cache-control': 'private, max-age=86400',
        'x-content-type-options': 'nosniff'
      }
    })
  })
}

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

  mountProductImageRoutes(router)

  router.post(
    '/products/seed-starter',
    requireWorkspacePermission('products:manage'),
    async (c) => {
      const body = parseSeedStarterBody(await c.req.text())
      return jsonCreated(
        c,
        await seedStarterCatalogTemplates(getActorOrThrow(c), getBindings(c), body)
      )
    }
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
          c.get('requestId'),
          parseIdempotencyKeyHeader(c.req.header('idempotency-key'))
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

  mountCatalogStockRoutes(router)
  mountCatalogOptionRoutes(router)
  mountCatalogCategoryRoutes(router)
  mountCatalogOpsRoutes(router)
  return router
}
