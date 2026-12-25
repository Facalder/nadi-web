import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  buildLikePattern,
  bumpModuleCache,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  deriveScopedId,
  isSqlitePrimaryKeyConflict,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { groupIngredientsByProduct, mapProductDto, normalizeSku } from './catalog-mappers'
import { createProductBatch, updateProductBatch } from './catalog-product-mutations'
import {
  findActiveProductsByIds,
  findProductById,
  findProductBySku,
  listIngredientsForProducts,
  listProductsCursor
} from './catalog-product-queries'
import { adjustProductStockBatch, softDeleteProductBatch } from './catalog-stock-mutations'
import type {
  AdjustStockInput,
  CreateProductInput,
  ListProductsQuery,
  ProductDto,
  ProductIngredientInput,
  UpdateProductInput
} from './catalog.types'

async function validateIngredients(
  db: AppDatabase,
  workspaceId: string,
  selfProductId: string | null,
  ingredients: ProductIngredientInput[]
): Promise<void> {
  if (ingredients.length === 0) {
    return
  }
  const uniqueIds = Array.from(new Set(ingredients.map((item) => item.ingredientId)))
  if (uniqueIds.length !== ingredients.length) {
    throw new BadRequestError('Daftar bahan baku tidak boleh duplikat')
  }
  if (selfProductId && uniqueIds.includes(selfProductId)) {
    throw new BadRequestError('Produk tidak dapat menjadi bahan baku dirinya sendiri')
  }
  const found = await findActiveProductsByIds(db, workspaceId, uniqueIds)
  if (found.length !== uniqueIds.length) {
    throw new NotFoundError('Sebagian bahan baku tidak ditemukan di toko ini')
  }
}

export async function listWorkspaceProducts(
  actor: AuthActor,
  query: ListProductsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<ProductDto>> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listProductsCursor(db, {
    workspaceId: workspace.workspaceId,
    likePattern: buildLikePattern(query.q),
    category: query.category,
    itemType: query.itemType,
    activeOnly: query.activeOnly,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  const ingMap = groupIngredientsByProduct(
    await listIngredientsForProducts(
      db,
      workspace.workspaceId,
      page.items.map((item) => item.id)
    )
  )
  return { ...page, items: page.items.map((row) => mapProductDto(row, ingMap.get(row.id) ?? [])) }
}

export async function getWorkspaceProduct(
  actor: AuthActor,
  productId: string,
  bindings: RuntimeBindings
): Promise<ProductDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const row = await findProductById(db, workspace.workspaceId, productId)
  if (!row) {
    throw new NotFoundError('Produk tidak ditemukan')
  }
  const ingMap = groupIngredientsByProduct(
    await listIngredientsForProducts(db, workspace.workspaceId, [productId])
  )
  return mapProductDto(row, ingMap.get(productId) ?? [])
}

export async function createWorkspaceProduct(
  actor: AuthActor,
  input: CreateProductInput,
  bindings: RuntimeBindings,
  requestId?: string,
  idempotencyKey?: string | null
): Promise<ProductDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const productId = idempotencyKey
    ? await deriveScopedId(`prod:${workspace.workspaceId}`, idempotencyKey)
    : crypto.randomUUID()

  if (idempotencyKey && (await findProductById(db, workspace.workspaceId, productId))) {
    return getWorkspaceProduct(actor, productId, bindings)
  }

  const sku = normalizeSku(input.sku) ?? null
  if (sku && (await findProductBySku(db, workspace.workspaceId, sku))) {
    throw new ConflictError('SKU produk sudah digunakan di toko ini', 'PRODUCT_SKU_CONFLICT')
  }
  const ingredients = input.ingredients ?? []
  await validateIngredients(db, workspace.workspaceId, null, ingredients)

  try {
    await createProductBatch(db, {
      id: productId,
      workspaceId: workspace.workspaceId,
      sku,
      name: input.name.trim(),
      category: input.category?.trim() || 'Umum',
      imageUrl: input.imageUrl?.trim() || null,
      itemType: input.itemType ?? 'finished_good',
      unit: input.unit ?? 'pcs',
      requiresKitchen: input.requiresKitchen ?? false,
      sellPriceIdr: input.sellPriceIdr,
      costPriceIdr: input.costPriceIdr ?? 0,
      stockQty: input.stockQty ?? 0,
      minStockThreshold: input.minStockThreshold ?? 0,
      maxStockThreshold: input.maxStockThreshold ?? null,
      isActive: input.isActive ?? true,
      ingredients,
      actorId: actor.userId,
      actorRole: workspace.roleSlug,
      requestId,
      now: new Date()
    })
  } catch (error) {
    if (
      idempotencyKey &&
      isSqlitePrimaryKeyConflict(error) &&
      (await findProductById(db, workspace.workspaceId, productId))
    ) {
      return getWorkspaceProduct(actor, productId, bindings)
    }
    throw error
  }

  await bumpModuleCache('catalog', bindings)
  return getWorkspaceProduct(actor, productId, bindings)
}

export async function updateWorkspaceProduct(
  actor: AuthActor,
  productId: string,
  input: UpdateProductInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ProductDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  if (!(await findProductById(db, workspace.workspaceId, productId))) {
    throw new NotFoundError('Produk tidak ditemukan')
  }
  const nextSku = normalizeSku(input.sku)
  if (nextSku && (await findProductBySku(db, workspace.workspaceId, nextSku, productId))) {
    throw new ConflictError('SKU produk sudah digunakan di toko ini', 'PRODUCT_SKU_CONFLICT')
  }
  if (input.ingredients) {
    await validateIngredients(db, workspace.workspaceId, productId, input.ingredients)
  }

  await updateProductBatch(db, {
    productId,
    workspaceId: workspace.workspaceId,
    updates: {
      ...(nextSku !== undefined ? { sku: nextSku } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.category !== undefined ? { category: input.category.trim() || 'Umum' } : {}),
      ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl?.trim() || null } : {}),
      ...(input.itemType !== undefined ? { itemType: input.itemType } : {}),
      ...(input.unit !== undefined ? { unit: input.unit } : {}),
      ...(input.requiresKitchen !== undefined ? { requiresKitchen: input.requiresKitchen } : {}),
      ...(input.sellPriceIdr !== undefined ? { sellPriceIdr: input.sellPriceIdr } : {}),
      ...(input.costPriceIdr !== undefined ? { costPriceIdr: input.costPriceIdr } : {}),
      ...(input.minStockThreshold !== undefined
        ? { minStockThreshold: input.minStockThreshold }
        : {}),
      ...(input.maxStockThreshold !== undefined
        ? { maxStockThreshold: input.maxStockThreshold }
        : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
    },
    replaceIngredients: input.ingredients,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })

  await bumpModuleCache('catalog', bindings)
  return getWorkspaceProduct(actor, productId, bindings)
}

export async function adjustWorkspaceProductStock(
  actor: AuthActor,
  productId: string,
  input: AdjustStockInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ProductDto> {
  const workspace = requireActiveWorkspace(actor)
  if (input.qtyDelta === 0) {
    throw new BadRequestError('Perubahan stok tidak boleh bernilai 0')
  }
  const db = requireDb(bindings)
  const existing = await findProductById(db, workspace.workspaceId, productId)
  if (!existing) {
    throw new NotFoundError('Produk tidak ditemukan')
  }

  await adjustProductStockBatch(db, {
    productId,
    workspaceId: workspace.workspaceId,
    qtyDelta: input.qtyDelta,
    qtyAfter: existing.stockQty + input.qtyDelta,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await bumpModuleCache('catalog', bindings)
  return getWorkspaceProduct(actor, productId, bindings)
}

export async function deleteWorkspaceProduct(
  actor: AuthActor,
  productId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; productId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findProductById(db, workspace.workspaceId, productId)
  if (!existing) {
    throw new NotFoundError('Produk tidak ditemukan')
  }
  const now = new Date()
  await softDeleteProductBatch(db, {
    productId,
    workspaceId: workspace.workspaceId,
    displayName: existing.name,
    snapshotJson: JSON.stringify({
      id: existing.id,
      sku: existing.sku,
      name: existing.name,
      sellPriceIdr: existing.sellPriceIdr
    }),
    purgeAfter: computeTrashPurgeDate(now),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpModuleCache('catalog', bindings)
  return { deleted: true, productId }
}
