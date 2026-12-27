import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import type { requireActiveWorkspace } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import { hasPermission } from '@/shared/permissions'
import { groupIngredientsByProduct, mapProductDto } from './catalog-mappers'
import { listActiveGroupIds, listProductGroupLinks } from './catalog-option-queries'
import {
  findActiveProductsByIds,
  findProductByImageUrl,
  listIngredientsForProducts,
  type listProductsCursor
} from './catalog-product-queries'
import type { ProductDto, ProductIngredientInput } from './catalog.types'

export async function validateImageUnused(
  db: AppDatabase,
  workspaceId: string,
  productId: string | null,
  imageUrl: string | null | undefined
): Promise<void> {
  if (!imageUrl) return
  const usedBy = await findProductByImageUrl(db, workspaceId, imageUrl, productId ?? undefined)
  if (usedBy) {
    throw new ConflictError(
      `Foto ini sudah dipakai ${usedBy.name}. Pakai foto lain untuk menu ini.`,
      'PRODUCT_IMAGE_CONFLICT'
    )
  }
}

export async function validateIngredients(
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

export async function validateOptionGroups(
  db: AppDatabase,
  workspaceId: string,
  groupIds: string[]
): Promise<void> {
  const found = await listActiveGroupIds(db, workspaceId, groupIds)
  if (found.length !== groupIds.length) {
    throw new BadRequestError('Sebagian pilihan menu tidak ditemukan atau dipilih dua kali')
  }
}

export async function toProductDtos(
  db: AppDatabase,
  workspace: ReturnType<typeof requireActiveWorkspace>,
  rows: Awaited<ReturnType<typeof listProductsCursor>>
): Promise<ProductDto[]> {
  const ids = rows.map((row) => row.id)
  const [ingredientRows, links] = await Promise.all([
    listIngredientsForProducts(db, workspace.workspaceId, ids),
    listProductGroupLinks(db, workspace.workspaceId, ids)
  ])
  const ingredients = groupIngredientsByProduct(ingredientRows)
  const canSeeCost = hasPermission(workspace.effectivePermissions, 'products:manage')
  return rows.map((row) =>
    mapProductDto(
      row,
      ingredients.get(row.id) ?? [],
      links.filter((link) => link.productId === row.id).map((link) => link.groupId),
      canSeeCost
    )
  )
}
