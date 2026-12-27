import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import {
  DEFAULT_MATERIAL_CATEGORY,
  DEFAULT_PRODUCT_CATEGORY,
  getDefaultCategory
} from '@/shared/constants'
import type { ProductItemType } from '@/shared/enums'
import {
  createCategoryBatch,
  listCategoriesWithCounts,
  renameCategoryBatch,
  reorderCategoriesBatch,
  softDeleteCategoryBatch
} from './catalog-category-queries'
import type { ProductCategoryDto } from './catalog.types'

function buildContext(actor: AuthActor, requestId?: string) {
  const workspace = requireActiveWorkspace(actor)
  return {
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  }
}

function isReservedDefaultName(name: string): boolean {
  const key = name.toLowerCase()
  return (
    key === DEFAULT_PRODUCT_CATEGORY.toLowerCase() ||
    key === DEFAULT_MATERIAL_CATEGORY.toLowerCase()
  )
}

function resolveDefaultForName(name: string): { name: string; itemType: ProductItemType } | null {
  const key = name.toLowerCase()
  if (key === DEFAULT_PRODUCT_CATEGORY.toLowerCase()) {
    return { name: DEFAULT_PRODUCT_CATEGORY, itemType: 'finished_good' }
  }
  if (key === DEFAULT_MATERIAL_CATEGORY.toLowerCase()) {
    return { name: DEFAULT_MATERIAL_CATEGORY, itemType: 'raw_material' }
  }
  return null
}

function assertNameAvailable(
  categories: readonly ProductCategoryDto[],
  name: string,
  selfId?: string
): void {
  const key = name.toLowerCase()
  if (categories.some((item) => item.id !== selfId && item.name.toLowerCase() === key)) {
    throw new ConflictError('Nama kategori sudah dipakai', 'CATEGORY_NAME_CONFLICT')
  }
}

async function loadEditableCategory(db: AppDatabase, workspaceId: string, categoryId: string) {
  const categories = await listCategoriesWithCounts(db, workspaceId)
  const current = categories.find((item) => item.id === categoryId)
  if (!current) {
    throw new NotFoundError('Kategori tidak ditemukan')
  }
  if (current.name === getDefaultCategory(current.itemType)) {
    throw new BadRequestError(
      `Kategori ${current.name} tidak bisa diubah atau dihapus`,
      'DEFAULT_CATEGORY_LOCKED'
    )
  }
  return { categories, current }
}

export async function listWorkspaceCategories(
  actor: AuthActor,
  bindings: RuntimeBindings,
  itemType?: ProductItemType
): Promise<ProductCategoryDto[]> {
  const workspace = requireActiveWorkspace(actor)
  return listCategoriesWithCounts(requireDb(bindings), workspace.workspaceId, itemType)
}

export async function createWorkspaceCategory(
  actor: AuthActor,
  input: { name: string; itemType?: ProductItemType },
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ProductCategoryDto> {
  const ctx = buildContext(actor, requestId)
  const db = requireDb(bindings)
  const categories = await listCategoriesWithCounts(db, ctx.workspaceId)
  assertNameAvailable(categories, input.name)
  const reserved = resolveDefaultForName(input.name)
  const itemType = reserved?.itemType ?? input.itemType ?? 'finished_good'
  const scoped = categories.filter((item) => item.itemType === itemType)
  const category = {
    id: crypto.randomUUID(),
    name: reserved?.name ?? input.name,
    itemType,
    sortOrder: (scoped.at(-1)?.sortOrder ?? -1) + 1
  }
  await createCategoryBatch(db, ctx, category)
  return { ...category, productCount: 0 }
}

export async function renameWorkspaceCategory(
  actor: AuthActor,
  categoryId: string,
  input: { name: string },
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ProductCategoryDto> {
  const ctx = buildContext(actor, requestId)
  const db = requireDb(bindings)
  const { categories, current } = await loadEditableCategory(db, ctx.workspaceId, categoryId)
  if (isReservedDefaultName(input.name)) {
    throw new ConflictError('Nama kategori sudah dipakai', 'CATEGORY_NAME_CONFLICT')
  }
  assertNameAvailable(categories, input.name, categoryId)
  if (input.name !== current.name) {
    await renameCategoryBatch(db, ctx, {
      categoryId,
      fromName: current.name,
      toName: input.name
    })
  }
  return { ...current, name: input.name }
}

export async function reorderWorkspaceCategories(
  actor: AuthActor,
  categoryIds: readonly string[],
  bindings: RuntimeBindings,
  itemType?: ProductItemType
): Promise<ProductCategoryDto[]> {
  const ctx = buildContext(actor)
  const db = requireDb(bindings)
  const known = new Set(
    (await listCategoriesWithCounts(db, ctx.workspaceId, itemType)).map((item) => item.id)
  )
  const isComplete =
    new Set(categoryIds).size === known.size &&
    categoryIds.length === known.size &&
    categoryIds.every((id) => known.has(id))
  if (!isComplete) {
    throw new ConflictError(
      'Daftar kategori sudah berubah. Muat ulang lalu coba lagi.',
      'CATEGORY_ORDER_STALE'
    )
  }
  await reorderCategoriesBatch(db, ctx, categoryIds)
  return listCategoriesWithCounts(db, ctx.workspaceId, itemType)
}

export async function deleteWorkspaceCategory(
  actor: AuthActor,
  categoryId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{
  deleted: true
  categoryId: string
  movedProductCount: number
  fallbackCategory: string
}> {
  const ctx = buildContext(actor, requestId)
  const db = requireDb(bindings)
  const { current } = await loadEditableCategory(db, ctx.workspaceId, categoryId)
  const fallbackCategory = getDefaultCategory(current.itemType)
  await softDeleteCategoryBatch(db, ctx, {
    categoryId,
    name: current.name,
    itemType: current.itemType,
    purgeAfter: computeTrashPurgeDate(ctx.now)
  })
  return { deleted: true, categoryId, movedProductCount: current.productCount, fallbackCategory }
}
