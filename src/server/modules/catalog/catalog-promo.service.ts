import 'server-only'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { groupPromoItems, mapPromoDto, parsePromoDates } from './catalog-mappers'
import { findActiveProductsByIds } from './catalog-product-queries'
import { createPromoBatch, softDeletePromoBatch, updatePromoBatch } from './catalog-promo-mutations'
import {
  findPromoByCode,
  findPromoById,
  listPromoItemsForPromos,
  listPromosCursor
} from './catalog-promo-queries'
import type { CreatePromoInput, ListCursorQuery, PromoDto, UpdatePromoInput } from './catalog.types'

export async function listWorkspacePromos(
  actor: AuthActor,
  query: ListCursorQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<PromoDto>> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listPromosCursor(db, {
    workspaceId: workspace.workspaceId,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  const itemMap = groupPromoItems(
    await listPromoItemsForPromos(
      db,
      workspace.workspaceId,
      page.items.map((item) => item.id)
    )
  )
  return { ...page, items: page.items.map((row) => mapPromoDto(row, itemMap.get(row.id) ?? [])) }
}

export async function createWorkspacePromo(
  actor: AuthActor,
  input: CreatePromoInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<PromoDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const code = input.code.trim().toUpperCase()
  if (await findPromoByCode(db, workspace.workspaceId, code)) {
    throw new ConflictError('Kode promo sudah digunakan di toko ini', 'PROMO_CODE_CONFLICT')
  }
  if (input.promoType === 'percentage' && input.discountValue > 100) {
    throw new BadRequestError('Diskon persentase maksimal 100%')
  }
  const { startsAt, endsAt } = parsePromoDates(input.startsAt, input.endsAt)
  const items = input.items ?? []
  if (items.length > 0) {
    const uniqueIds = Array.from(new Set(items.map((item) => item.productId)))
    const found = await findActiveProductsByIds(db, workspace.workspaceId, uniqueIds)
    if (found.length !== uniqueIds.length) {
      throw new NotFoundError('Sebagian produk promo tidak ditemukan')
    }
  }

  const promoId = crypto.randomUUID()
  await createPromoBatch(db, {
    id: promoId,
    workspaceId: workspace.workspaceId,
    code,
    name: input.name.trim(),
    promoType: input.promoType,
    discountValue: input.discountValue,
    minPurchaseIdr: input.minPurchaseIdr ?? 0,
    startsAt,
    endsAt,
    isActive: input.isActive ?? true,
    items,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await bumpModuleCache('catalog', bindings)
  const created = await findPromoById(db, workspace.workspaceId, promoId)
  if (!created) {
    throw new NotFoundError('Promo tidak ditemukan')
  }
  const itemMap = groupPromoItems(
    await listPromoItemsForPromos(db, workspace.workspaceId, [promoId])
  )
  return mapPromoDto(created, itemMap.get(promoId) ?? [])
}

export async function updateWorkspacePromo(
  actor: AuthActor,
  promoId: string,
  input: UpdatePromoInput,
  bindings: RuntimeBindings
): Promise<PromoDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findPromoById(db, workspace.workspaceId, promoId)
  if (!existing) {
    throw new NotFoundError('Promo tidak ditemukan')
  }
  const nextCode = input.code?.trim().toUpperCase()
  if (nextCode && (await findPromoByCode(db, workspace.workspaceId, nextCode, promoId))) {
    throw new ConflictError('Kode promo sudah digunakan di toko ini', 'PROMO_CODE_CONFLICT')
  }
  const dates =
    input.startsAt !== undefined || input.endsAt !== undefined
      ? parsePromoDates(
          input.startsAt ?? existing.startsAt.toISOString(),
          input.endsAt ?? existing.endsAt.toISOString()
        )
      : null

  await updatePromoBatch(db, {
    promoId,
    workspaceId: workspace.workspaceId,
    updates: {
      ...(nextCode ? { code: nextCode } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.promoType !== undefined ? { promoType: input.promoType } : {}),
      ...(input.discountValue !== undefined ? { discountValue: input.discountValue } : {}),
      ...(input.minPurchaseIdr !== undefined ? { minPurchaseIdr: input.minPurchaseIdr } : {}),
      ...(dates ? { startsAt: dates.startsAt, endsAt: dates.endsAt } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
    },
    replaceItems: input.items,
    actorId: actor.userId,
    now: new Date()
  })
  await bumpModuleCache('catalog', bindings)
  const updated = await findPromoById(db, workspace.workspaceId, promoId)
  if (!updated) {
    throw new NotFoundError('Promo tidak ditemukan')
  }
  const itemMap = groupPromoItems(
    await listPromoItemsForPromos(db, workspace.workspaceId, [promoId])
  )
  return mapPromoDto(updated, itemMap.get(promoId) ?? [])
}

export async function deleteWorkspacePromo(
  actor: AuthActor,
  promoId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; promoId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findPromoById(db, workspace.workspaceId, promoId)
  if (!existing) {
    throw new NotFoundError('Promo tidak ditemukan')
  }
  const now = new Date()
  await softDeletePromoBatch(db, {
    promoId,
    workspaceId: workspace.workspaceId,
    displayName: `${existing.name} (${existing.code})`,
    snapshotJson: JSON.stringify({ id: existing.id, code: existing.code, name: existing.name }),
    purgeAfter: computeTrashPurgeDate(now),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpModuleCache('catalog', bindings)
  return { deleted: true, promoId }
}
