import 'server-only'
import { and, asc, desc, eq, exists, gte, inArray, isNull, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { posTransactionItems, posTransactions, products } from '@/server/db/schema'
import { TX_FIELDS } from './pos-tx-fields'

function hasKitchenItem(db: AppDatabase, workspaceId: string) {
  return exists(
    db
      .select({ id: posTransactionItems.id })
      .from(posTransactionItems)
      .innerJoin(products, eq(products.id, posTransactionItems.productId))
      .where(
        and(
          eq(posTransactionItems.workspaceId, workspaceId),
          eq(posTransactionItems.transactionId, posTransactions.id),
          eq(products.workspaceId, workspaceId),
          eq(products.requiresKitchen, true)
        )
      )
  )
}

export async function listKitchenTransactions(db: AppDatabase, workspaceId: string) {
  return db
    .select(TX_FIELDS)
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        inArray(posTransactions.fulfillmentStatus, ['queued', 'preparing', 'ready']),
        isNull(posTransactions.deletedAt)
      )
    )
    .orderBy(asc(posTransactions.transactedAt), asc(posTransactions.id))
    .limit(100)
}

export async function listRecentCompletedKitchenTransactions(
  db: AppDatabase,
  workspaceId: string,
  sinceDate: Date
) {
  return db
    .select(TX_FIELDS)
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.fulfillmentStatus, 'completed'),
        eq(posTransactions.status, 'completed'),
        gte(posTransactions.updatedAt, sinceDate),
        hasKitchenItem(db, workspaceId),
        isNull(posTransactions.deletedAt)
      )
    )
    .orderBy(desc(posTransactions.updatedAt), desc(posTransactions.id))
    .limit(20)
}

export async function listRecentVoidedKitchenTransactions(
  db: AppDatabase,
  workspaceId: string,
  sinceDate: Date
) {
  return db
    .select(TX_FIELDS)
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        eq(posTransactions.status, 'voided'),
        gte(posTransactions.voidedAt, sinceDate),
        hasKitchenItem(db, workspaceId),
        isNull(posTransactions.deletedAt)
      )
    )
    .orderBy(desc(posTransactions.voidedAt), desc(posTransactions.id))
    .limit(20)
}

export async function findKitchenMarker(db: AppDatabase, workspaceId: string, sinceDate: Date) {
  const rows = await db
    .select({
      total: sql<number>`count(*)`,
      latest: sql<number>`coalesce(max(${posTransactions.updatedAt}), 0)`
    })
    .from(posTransactions)
    .where(
      and(
        eq(posTransactions.workspaceId, workspaceId),
        gte(posTransactions.updatedAt, sinceDate),
        isNull(posTransactions.deletedAt)
      )
    )
  return `${rows[0]?.total ?? 0}:${rows[0]?.latest ?? 0}`
}
