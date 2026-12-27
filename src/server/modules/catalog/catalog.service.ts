import 'server-only'
import { ConflictError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  buildLikePattern,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  deriveScopedId,
  isSqlitePrimaryKeyConflict,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { loadCategoryNameResolver } from '@/server/db/product-category-helpers'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { getProductCodePrefix, resolveUniqueNamedCode } from '@/shared/code-generator'
import { normalizeSku } from './catalog-mappers'
import { listOptionNamesUsingIngredient } from './catalog-option-queries'
import { createProductBatch, updateProductBatch } from './catalog-product-mutations'
import { findProductById, findProductBySku, listProductsCursor } from './catalog-product-queries'
import {
  toProductDtos,
  validateImageUnused,
  validateIngredients,
  validateOptionGroups
} from './catalog-product-support'
import { softDeleteProductBatch } from './catalog-stock-mutations'
import { listMenuNamesUsingIngredient } from './catalog-stock-queries'
import type {
  CreateProductInput,
  ListProductsQuery,
  ProductDto,
  UpdateProductInput
} from './catalog.types'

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
    lowStockOnly: query.lowStockOnly,
    archived: query.archived,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  return { ...page, items: await toProductDtos(db, workspace, page.items) }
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
  const [dto] = await toProductDtos(db, workspace, [row])
  if (!dto) {
    throw new NotFoundError('Produk tidak ditemukan')
  }
  return dto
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

  const explicitSku = normalizeSku(input.sku) ?? null
  if (explicitSku && (await findProductBySku(db, workspace.workspaceId, explicitSku))) {
    throw new ConflictError('SKU produk sudah digunakan di toko ini', 'PRODUCT_SKU_CONFLICT')
  }
  const itemType = input.itemType ?? 'finished_good'
  const sku =
    explicitSku ??
    (await resolveUniqueNamedCode(getProductCodePrefix(itemType), input.name, async (candidate) =>
      Boolean(await findProductBySku(db, workspace.workspaceId, candidate))
    ))
  const imageUrl = input.imageUrl?.trim() || null
  await validateImageUnused(db, workspace.workspaceId, null, imageUrl)
  const ingredients = input.ingredients ?? []
  await validateIngredients(db, workspace.workspaceId, null, ingredients)
  const optionGroupIds = input.optionGroupIds ?? []
  await validateOptionGroups(db, workspace.workspaceId, optionGroupIds)
  const resolveCategory = await loadCategoryNameResolver(db, workspace.workspaceId)

  try {
    await createProductBatch(db, {
      id: productId,
      workspaceId: workspace.workspaceId,
      sku,
      name: input.name.trim(),
      category: resolveCategory(input.category, itemType),
      imageUrl,
      itemType,
      unit: input.unit ?? 'pcs',
      requiresKitchen: input.requiresKitchen ?? false,
      sellPriceIdr: input.sellPriceIdr,
      costPriceIdr: input.costPriceIdr ?? 0,
      stockQty: input.stockQty ?? 0,
      minStockThreshold: input.minStockThreshold ?? 0,
      maxStockThreshold: input.maxStockThreshold ?? null,
      isActive: input.isActive ?? true,
      ingredients,
      optionGroupIds,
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
  const current = await findProductById(db, workspace.workspaceId, productId)
  if (!current) {
    throw new NotFoundError('Produk tidak ditemukan')
  }
  const nextSku = normalizeSku(input.sku)
  if (nextSku && (await findProductBySku(db, workspace.workspaceId, nextSku, productId))) {
    throw new ConflictError('SKU produk sudah digunakan di toko ini', 'PRODUCT_SKU_CONFLICT')
  }
  const imageUrl = input.imageUrl === undefined ? undefined : input.imageUrl?.trim() || null
  if (imageUrl !== current.imageUrl) {
    await validateImageUnused(db, workspace.workspaceId, productId, imageUrl)
  }
  if (input.ingredients) {
    await validateIngredients(db, workspace.workspaceId, productId, input.ingredients)
  }
  if (input.optionGroupIds) {
    await validateOptionGroups(db, workspace.workspaceId, input.optionGroupIds)
  }
  const resolveCategory = await loadCategoryNameResolver(db, workspace.workspaceId)
  const nextItemType = input.itemType ?? current.itemType

  await updateProductBatch(db, {
    productId,
    workspaceId: workspace.workspaceId,
    nextItemType,
    updates: {
      ...(nextSku !== undefined ? { sku: nextSku } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.category !== undefined
        ? { category: resolveCategory(input.category, nextItemType) }
        : {}),
      ...(imageUrl !== undefined ? { imageUrl } : {}),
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
    replaceOptionGroupIds: input.optionGroupIds,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })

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
  const usedBy = (
    await Promise.all([
      listMenuNamesUsingIngredient(db, workspace.workspaceId, productId),
      listOptionNamesUsingIngredient(db, workspace.workspaceId, productId)
    ])
  ).flat()
  if (usedBy.length > 0) {
    throw new ConflictError(
      `${existing.name} masih dipakai di ${usedBy.join(', ')}. Ubah resep atau pilihannya dulu.`,
      'INGREDIENT_IN_USE'
    )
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
  return { deleted: true, productId }
}
