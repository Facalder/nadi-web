import 'server-only'
import { BadRequestError, NotFoundError } from '@/server/api/errors'
import {
  bumpModuleCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { OptionGroupInput } from '@/shared/menu-options'
import {
  createOptionGroupBatch,
  softDeleteOptionGroupBatch,
  updateOptionGroupBatch
} from './catalog-option-mutations'
import { listOptionGroupRows, listOptionRows } from './catalog-option-queries'
import { findActiveProductsByIds } from './catalog-product-queries'
import type { MenuOptionGroupDto } from './catalog.types'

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

async function loadOptionGroups(
  db: AppDatabase,
  workspaceId: string
): Promise<MenuOptionGroupDto[]> {
  const [groups, options] = await Promise.all([
    listOptionGroupRows(db, workspaceId),
    listOptionRows(db, workspaceId)
  ])
  return groups.map((group) => ({
    ...group,
    options: options
      .filter((option) => option.groupId === group.id)
      .map((option) => ({
        id: option.id,
        name: option.name,
        priceDeltaIdr: option.priceDeltaIdr,
        isActive: option.isActive,
        ingredientId: option.ingredientId,
        ingredientName: option.ingredientName,
        ingredientUnit: option.ingredientUnit,
        ingredientQty: option.ingredientId ? option.ingredientQty : null,
        availableQty:
          option.ingredientStockQty !== null && option.ingredientQty
            ? Math.floor(option.ingredientStockQty / option.ingredientQty)
            : null
      }))
  }))
}

async function loadGroupOrThrow(
  db: AppDatabase,
  workspaceId: string,
  groupId: string
): Promise<MenuOptionGroupDto> {
  const group = (await loadOptionGroups(db, workspaceId)).find((item) => item.id === groupId)
  if (!group) {
    throw new NotFoundError('Pilihan menu tidak ditemukan')
  }
  return group
}

async function assertIngredientsUsable(
  db: AppDatabase,
  workspaceId: string,
  input: OptionGroupInput
): Promise<void> {
  const ids = Array.from(
    new Set(input.options.flatMap((option) => (option.ingredientId ? [option.ingredientId] : [])))
  )
  const found = await findActiveProductsByIds(db, workspaceId, ids)
  if (found.filter((item) => item.itemType === 'raw_material').length !== ids.length) {
    throw new BadRequestError('Bahan untuk pilihan harus berupa bahan baku aktif di toko ini')
  }
}

export async function listWorkspaceOptionGroups(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<MenuOptionGroupDto[]> {
  const { workspaceId } = requireActiveWorkspace(actor)
  return loadOptionGroups(requireDb(bindings), workspaceId)
}

export async function createWorkspaceOptionGroup(
  actor: AuthActor,
  input: OptionGroupInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<MenuOptionGroupDto> {
  const ctx = buildContext(actor, requestId)
  const db = requireDb(bindings)
  if (input.options.some((option) => option.id)) {
    throw new BadRequestError('Grup baru tidak boleh memakai pilihan yang sudah ada')
  }
  await assertIngredientsUsable(db, ctx.workspaceId, input)
  const groupId = crypto.randomUUID()
  await createOptionGroupBatch(db, ctx, groupId, input)
  await bumpModuleCache('catalog', bindings)
  return loadGroupOrThrow(db, ctx.workspaceId, groupId)
}

export async function updateWorkspaceOptionGroup(
  actor: AuthActor,
  groupId: string,
  input: OptionGroupInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<MenuOptionGroupDto> {
  const ctx = buildContext(actor, requestId)
  const db = requireDb(bindings)
  const current = await loadGroupOrThrow(db, ctx.workspaceId, groupId)
  const keptIds = input.options.flatMap((option) => (option.id ? [option.id] : []))
  const currentIds = new Set(current.options.map((option) => option.id))
  if (new Set(keptIds).size !== keptIds.length || keptIds.some((id) => !currentIds.has(id))) {
    throw new BadRequestError('Daftar pilihan sudah berubah. Muat ulang lalu coba lagi.')
  }
  await assertIngredientsUsable(db, ctx.workspaceId, input)
  const removedIds = [...currentIds].filter((id) => !keptIds.includes(id))
  await updateOptionGroupBatch(db, ctx, groupId, input, removedIds)
  await bumpModuleCache('catalog', bindings)
  return loadGroupOrThrow(db, ctx.workspaceId, groupId)
}

export async function deleteWorkspaceOptionGroup(
  actor: AuthActor,
  groupId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; groupId: string }> {
  const ctx = buildContext(actor, requestId)
  const db = requireDb(bindings)
  const current = await loadGroupOrThrow(db, ctx.workspaceId, groupId)
  await softDeleteOptionGroupBatch(db, ctx, {
    groupId,
    name: current.name,
    purgeAfter: computeTrashPurgeDate(ctx.now)
  })
  await bumpModuleCache('catalog', bindings)
  return { deleted: true, groupId }
}
