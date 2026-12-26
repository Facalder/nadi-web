import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  bumpModuleCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { DEFAULT_PRODUCT_CATEGORY } from '@/shared/constants'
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
  if (current.name === DEFAULT_PRODUCT_CATEGORY) {
    throw new BadRequestError(
      'Kategori Umum tidak bisa diubah atau dihapus',
      'DEFAULT_CATEGORY_LOCKED'
    )
  }
  return { categories, current }
}

export async function listWorkspaceCategories(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<ProductCategoryDto[]> {
  const workspace = requireActiveWorkspace(actor)
  return listCategoriesWithCounts(requireDb(bindings), workspace.workspaceId)
}

export async function createWorkspaceCategory(
  actor: AuthActor,
  input: { name: string },
  bindings: RuntimeBindings,
  requestId?: string
): Promise<ProductCategoryDto> {
  const ctx = buildContext(actor, requestId)
  const db = requireDb(bindings)
  const categories = await listCategoriesWithCounts(db, ctx.workspaceId)
  assertNameAvailable(categories, input.name)
  const isDefault = input.name.toLowerCase() === DEFAULT_PRODUCT_CATEGORY.toLowerCase()
  const category = {
    id: crypto.randomUUID(),
    name: isDefault ? DEFAULT_PRODUCT_CATEGORY : input.name,
    sortOrder: (categories.at(-1)?.sortOrder ?? -1) + 1
  }
  await createCategoryBatch(db, ctx, category)
  await bumpModuleCache('catalog', bindings)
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
  if (input.name.toLowerCase() === DEFAULT_PRODUCT_CATEGORY.toLowerCase()) {
    throw new ConflictError('Nama kategori sudah dipakai', 'CATEGORY_NAME_CONFLICT')
  }
  assertNameAvailable(categories, input.name, categoryId)
  if (input.name !== current.name) {
    await renameCategoryBatch(db, ctx, {
      categoryId,
      fromName: current.name,
      toName: input.name
    })
    await bumpModuleCache('catalog', bindings)
  }
  return { ...current, name: input.name }
}

export async function reorderWorkspaceCategories(
  actor: AuthActor,
  categoryIds: readonly string[],
  bindings: RuntimeBindings
): Promise<ProductCategoryDto[]> {
  const ctx = buildContext(actor)
  const db = requireDb(bindings)
  const known = new Set(
    (await listCategoriesWithCounts(db, ctx.workspaceId)).map((item) => item.id)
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
  await bumpModuleCache('catalog', bindings)
  return listCategoriesWithCounts(db, ctx.workspaceId)
}

export async function deleteWorkspaceCategory(
  actor: AuthActor,
  categoryId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; categoryId: string; movedProductCount: number }> {
  const ctx = buildContext(actor, requestId)
  const db = requireDb(bindings)
  const { current } = await loadEditableCategory(db, ctx.workspaceId, categoryId)
  await softDeleteCategoryBatch(db, ctx, {
    categoryId,
    name: current.name,
    purgeAfter: computeTrashPurgeDate(ctx.now)
  })
  await bumpModuleCache('catalog', bindings)
  return { deleted: true, categoryId, movedProductCount: current.productCount }
}
