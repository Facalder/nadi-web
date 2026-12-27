import 'server-only'
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { resolveUniquePromoCode } from '@/shared/code-generator'
import { groupPromoItems, mapPromoDto, parsePromoDates } from './catalog-mappers'
import { findActiveProductsByIds } from './catalog-product-queries'
import { createPromoBatch, softDeletePromoBatch, updatePromoBatch } from './catalog-promo-mutations'
import {
  findPromoByCode,
  findPromoById,
  findWorkspaceDiscountPolicyLimits,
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
    archived: query.archived,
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

async function assertDiscountWithinRoleLimit(
  db: AppDatabase,
  workspace: WorkspaceAccessContext,
  promoType: string,
  discountValue: number
): Promise<void> {
  if (promoType !== 'percentage') {
    return
  }
  if (discountValue > 100) {
    throw new BadRequestError('Diskon persentase maksimal 100%')
  }
  if (workspace.systemKey === 'owner') {
    return
  }
  const policy = await findWorkspaceDiscountPolicyLimits(db, workspace.workspaceId)
  const cap = policy
    ? Math.min(
        workspace.maxDiscountPercent ?? policy.managerMaxDiscountPercent,
        policy.maxDiscountPercent
      )
    : workspace.maxDiscountPercent
  if (cap !== null && discountValue > cap) {
    throw new ForbiddenError(
      `Diskon ${discountValue}% melebihi batas delegasi jabatan (${cap}%)`,
      'DELEGATION_LIMIT_EXCEEDED'
    )
  }
}

export async function createWorkspacePromo(
  actor: AuthActor,
  input: CreatePromoInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<PromoDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const explicitCode = input.code?.trim().toUpperCase() || null
  if (explicitCode && (await findPromoByCode(db, workspace.workspaceId, explicitCode))) {
    throw new ConflictError('Kode promo sudah digunakan di toko ini', 'PROMO_CODE_CONFLICT')
  }
  const code =
    explicitCode ??
    (await resolveUniquePromoCode(async (candidate) =>
      Boolean(await findPromoByCode(db, workspace.workspaceId, candidate))
    ))
  await assertDiscountWithinRoleLimit(db, workspace, input.promoType, input.discountValue)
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
  const nextType = input.promoType ?? existing.promoType
  const nextDiscount = input.discountValue ?? existing.discountValue
  if (input.promoType !== undefined || input.discountValue !== undefined) {
    await assertDiscountWithinRoleLimit(db, workspace, nextType, nextDiscount)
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
  return { deleted: true, promoId }
}
