import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildInsertStatements } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, promoItems, promos, trash, workspaceAiPolicies } from '@/server/db/schema'
import type { PromoType } from '@/shared/enums'
import type { PromoItemInput } from './catalog.types'

export async function createPromoBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    code: string
    name: string
    promoType: PromoType
    discountValue: number
    minPurchaseIdr: number
    startsAt: Date
    endsAt: Date
    isActive: boolean
    items: PromoItemInput[]
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    db.insert(promos).values({
      id: params.id,
      workspaceId: params.workspaceId,
      code: params.code,
      name: params.name,
      promoType: params.promoType,
      discountValue: params.discountValue,
      minPurchaseIdr: params.minPurchaseIdr,
      startsAt: params.startsAt,
      endsAt: params.endsAt,
      isActive: params.isActive,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'promo_created',
      entityType: 'promo',
      entityId: params.id,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ]

  if (params.items.length > 0) {
    stmts.push(
      ...buildInsertStatements(
        db,
        promoItems,
        params.items.map((item) => ({
          workspaceId: params.workspaceId,
          promoId: params.id,
          productId: item.productId,
          requiredQty: item.requiredQty,
          createdAt: params.now,
          updatedAt: params.now
        }))
      )
    )
  }

  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}

export async function updatePromoBatch(
  db: AppDatabase,
  params: {
    promoId: string
    workspaceId: string
    updates: {
      code?: string
      name?: string
      promoType?: PromoType
      discountValue?: number
      minPurchaseIdr?: number
      startsAt?: Date
      endsAt?: Date
      isActive?: boolean
    }
    replaceItems?: PromoItemInput[]
    actorId: string
    now: Date
  }
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    db
      .update(promos)
      .set({
        ...params.updates,
        catalogVersion: sql`${promos.catalogVersion} + 1`,
        updatedAt: params.now
      })
      .where(
        and(
          eq(promos.id, params.promoId),
          eq(promos.workspaceId, params.workspaceId),
          isNull(promos.deletedAt)
        )
      ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId))
  ]

  if (params.replaceItems !== undefined) {
    stmts.push(
      db
        .update(promoItems)
        .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
        .where(
          and(
            eq(promoItems.workspaceId, params.workspaceId),
            eq(promoItems.promoId, params.promoId),
            isNull(promoItems.deletedAt)
          )
        )
    )
    if (params.replaceItems.length > 0) {
      stmts.push(
        ...buildInsertStatements(
          db,
          promoItems,
          params.replaceItems.map((item) => ({
            workspaceId: params.workspaceId,
            promoId: params.promoId,
            productId: item.productId,
            requiredQty: item.requiredQty,
            createdAt: params.now,
            updatedAt: params.now
          }))
        )
      )
    }
  }

  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}

export async function softDeletePromoBatch(
  db: AppDatabase,
  params: {
    promoId: string
    workspaceId: string
    displayName: string
    snapshotJson: string
    purgeAfter: Date
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db
      .update(promos)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(promos.id, params.promoId),
          eq(promos.workspaceId, params.workspaceId),
          isNull(promos.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'promo',
      entityId: params.promoId,
      displayName: params.displayName,
      snapshotJson: params.snapshotJson,
      deletedBy: params.actorId,
      deletedAt: params.now,
      purgeAfter: params.purgeAfter
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'trash',
      action: 'promo_soft_deleted',
      entityType: 'promo',
      entityId: params.promoId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
