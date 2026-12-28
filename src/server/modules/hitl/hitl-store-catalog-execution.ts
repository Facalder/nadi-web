import 'server-only'
import { BadRequestError, ConflictError } from '@/server/api/errors'
import { computeTrashPurgeDate } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import {
  createCategoryBatch,
  listCategoriesWithCounts,
  renameCategoryBatch,
  softDeleteCategoryBatch
} from '@/server/modules/catalog/catalog-category-queries'
import {
  createOptionGroupBatch,
  softDeleteOptionGroupBatch
} from '@/server/modules/catalog/catalog-option-mutations'
import { listOptionGroupRows } from '@/server/modules/catalog/catalog-option-queries'
import { getDefaultCategory } from '@/shared/constants'
import type { BuildExecutionContext } from './hitl-execution-ops'
import type { StoreExecution, StorePayload } from './hitl-store-payload'

function mutationContext(ctx: BuildExecutionContext, actorId: string) {
  return {
    workspaceId: ctx.workspaceId,
    actorId,
    actorRole: ctx.actorRole,
    requestId: ctx.requestId,
    now: ctx.now
  }
}

function isDefaultName(name: string): boolean {
  const key = name.toLowerCase()
  return [getDefaultCategory('finished_good'), getDefaultCategory('raw_material')].some(
    (item) => item.toLowerCase() === key
  )
}

export async function planCategoryOperation(
  ctx: BuildExecutionContext,
  payload: StorePayload,
  actorId: string
): Promise<StoreExecution | { conflict: string }> {
  const mutation = mutationContext(ctx, actorId)
  const categories = await listCategoriesWithCounts(ctx.db, ctx.workspaceId)
  const name = payload.name ?? ''
  const current = categories.find((item) => item.id === payload.targetId)
  if (payload.operation !== 'category_delete') {
    const taken = categories.some(
      (item) => item.id !== current?.id && item.name.toLowerCase() === name.toLowerCase()
    )
    if (!name || taken || isDefaultName(name)) {
      throw new ConflictError('Nama kategori sudah dipakai', 'CATEGORY_NAME_CONFLICT')
    }
  }
  if (payload.operation === 'category_create') {
    const itemType = payload.itemType ?? 'finished_good'
    const scoped = categories.filter((item) => item.itemType === itemType)
    const id = crypto.randomUUID()
    const sortOrder = (scoped.at(-1)?.sortOrder ?? -1) + 1
    return {
      entityType: 'product_category',
      entityId: id,
      write: (db: AppDatabase) =>
        createCategoryBatch(db, mutation, { id, name, itemType, sortOrder })
    }
  }
  if (!current) return { conflict: `Kategori ${payload.label} sudah tidak ada` }
  if (current.name === getDefaultCategory(current.itemType)) {
    throw new BadRequestError(`Kategori ${current.name} tidak bisa diubah atau dihapus`)
  }
  const target = { entityType: 'product_category', entityId: current.id }
  if (payload.operation === 'category_rename') {
    return {
      ...target,
      write: (db: AppDatabase) =>
        renameCategoryBatch(db, mutation, {
          categoryId: current.id,
          fromName: current.name,
          toName: name
        })
    }
  }
  return {
    ...target,
    write: (db: AppDatabase) =>
      softDeleteCategoryBatch(db, mutation, {
        categoryId: current.id,
        name: current.name,
        itemType: current.itemType,
        purgeAfter: computeTrashPurgeDate(ctx.now)
      })
  }
}

export async function planOptionGroupOperation(
  ctx: BuildExecutionContext,
  payload: StorePayload,
  actorId: string
): Promise<StoreExecution | { conflict: string }> {
  const mutation = mutationContext(ctx, actorId)
  if (payload.operation === 'option_group_create') {
    const group = payload.group
    if (!group || group.options.some((option) => option.id || option.ingredientId)) {
      throw new BadRequestError('Isi grup opsi pada saran tidak valid')
    }
    const id = crypto.randomUUID()
    return {
      entityType: 'menu_option_group',
      entityId: id,
      write: (db: AppDatabase) => createOptionGroupBatch(db, mutation, id, group)
    }
  }
  const groups = await listOptionGroupRows(ctx.db, ctx.workspaceId)
  const current = groups.find((item) => item.id === payload.targetId)
  if (!current) return { conflict: `Grup opsi ${payload.label} sudah tidak ada` }
  return {
    entityType: 'menu_option_group',
    entityId: current.id,
    write: (db: AppDatabase) =>
      softDeleteOptionGroupBatch(db, mutation, {
        groupId: current.id,
        name: current.name,
        purgeAfter: computeTrashPurgeDate(ctx.now)
      })
  }
}
