import 'server-only'
import { and, desc, eq, isNotNull, isNull, lt, ne, or } from 'drizzle-orm'
import { inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { products, promoItems, promos, workspaceAiPolicies } from '@/server/db/schema'

const PROMO_FIELDS = {
  id: promos.id,
  workspaceId: promos.workspaceId,
  code: promos.code,
  name: promos.name,
  promoType: promos.promoType,
  discountValue: promos.discountValue,
  minPurchaseIdr: promos.minPurchaseIdr,
  startsAt: promos.startsAt,
  endsAt: promos.endsAt,
  isActive: promos.isActive,
  catalogVersion: promos.catalogVersion,
  createdAt: promos.createdAt,
  updatedAt: promos.updatedAt
}

export async function listPromosCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    archived?: boolean
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [
    eq(promos.workspaceId, params.workspaceId),
    isNull(promos.deletedAt),
    params.archived ? isNotNull(promos.archivedAt) : isNull(promos.archivedAt)
  ]
  if (params.cursorCreatedAt && params.cursorId) {
    const cursorFilter = or(
      lt(promos.createdAt, params.cursorCreatedAt),
      and(eq(promos.createdAt, params.cursorCreatedAt), lt(promos.id, params.cursorId))
    )
    if (cursorFilter) {
      conditions.push(cursorFilter)
    }
  }
  return db
    .select(PROMO_FIELDS)
    .from(promos)
    .where(and(...conditions))
    .orderBy(desc(promos.createdAt), desc(promos.id))
    .limit(params.limit + 1)
}

export async function findPromoById(db: AppDatabase, workspaceId: string, promoId: string) {
  const rows = await db
    .select(PROMO_FIELDS)
    .from(promos)
    .where(
      and(eq(promos.id, promoId), eq(promos.workspaceId, workspaceId), isNull(promos.deletedAt))
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findPromoByCode(
  db: AppDatabase,
  workspaceId: string,
  code: string,
  excludePromoId?: string
) {
  const conditions = [
    eq(promos.workspaceId, workspaceId),
    eq(promos.code, code),
    isNull(promos.deletedAt)
  ]
  if (excludePromoId) {
    conditions.push(ne(promos.id, excludePromoId))
  }
  const rows = await db
    .select({ id: promos.id })
    .from(promos)
    .where(and(...conditions))
    .limit(1)
  return rows[0] ?? null
}

export async function findWorkspaceDiscountPolicyLimits(db: AppDatabase, workspaceId: string) {
  const rows = await db
    .select({
      maxDiscountPercent: workspaceAiPolicies.maxDiscountPercent,
      managerMaxDiscountPercent: workspaceAiPolicies.managerMaxDiscountPercent
    })
    .from(workspaceAiPolicies)
    .where(eq(workspaceAiPolicies.workspaceId, workspaceId))
    .limit(1)
  return rows[0] ?? null
}

export async function listPromoItemsForPromos(
  db: AppDatabase,
  workspaceId: string,
  promoIds: string[]
) {
  if (promoIds.length === 0) {
    return []
  }
  return db
    .select({
      id: promoItems.id,
      promoId: promoItems.promoId,
      productId: promoItems.productId,
      productName: products.name,
      requiredQty: promoItems.requiredQty
    })
    .from(promoItems)
    .innerJoin(products, eq(promoItems.productId, products.id))
    .where(
      and(
        eq(promoItems.workspaceId, workspaceId),
        inIds(promoItems.promoId, promoIds),
        isNull(promoItems.deletedAt),
        isNull(products.deletedAt)
      )
    )
}
