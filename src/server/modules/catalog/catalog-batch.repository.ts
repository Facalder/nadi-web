import 'server-only'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildInsertStatements, inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { buildEnsureCategoryStatements } from '@/server/db/product-category-helpers'
import { auditLogs, products, promos, suppliers, trash } from '@/server/db/schema'
import type {
  ProductBatchActionInput,
  PromoBatchActionInput,
  SupplierBatchActionInput
} from '@/shared/batch-schemas'

type BatchCtx = {
  workspaceId: string
  actorId: string
  actorRole: string
  now: Date
  purgeAfter: Date
}

function buildAuditInsert(
  db: AppDatabase,
  ctx: BatchCtx,
  action: string,
  entityType: string,
  count: number
): BatchItem<'sqlite'> {
  return db.insert(auditLogs).values({
    workspaceId: ctx.workspaceId,
    eventCategory: action.endsWith('delete') ? 'trash' : 'pos',
    action,
    entityType,
    entityId: `batch:${count}`,
    actorId: ctx.actorId,
    actorRole: ctx.actorRole,
    executionStatus: 'executed',
    occurredAt: ctx.now
  })
}

async function runBatch(db: AppDatabase, stmts: BatchItem<'sqlite'>[]): Promise<void> {
  if (stmts.length === 0) return
  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}

export async function executeProductsBatch(
  db: AppDatabase,
  ctx: BatchCtx,
  input: ProductBatchActionInput
) {
  const matched = await db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      itemType: products.itemType
    })
    .from(products)
    .where(
      and(
        eq(products.workspaceId, ctx.workspaceId),
        isNull(products.deletedAt),
        inIds(products.id, input.ids)
      )
    )
  const validIds = matched.map((r) => r.id)
  if (validIds.length === 0)
    return { processedCount: 0, skippedCount: input.ids.length, skippedItems: [] }

  const filter = and(
    eq(products.workspaceId, ctx.workspaceId),
    isNull(products.deletedAt),
    inIds(products.id, validIds)
  )
  const stmts: BatchItem<'sqlite'>[] = []

  if (input.action === 'archive' || input.action === 'unarchive') {
    const isArchive = input.action === 'archive'
    stmts.push(
      db
        .update(products)
        .set({
          archivedAt: isArchive ? ctx.now : null,
          archivedBy: isArchive ? ctx.actorId : null,
          updatedAt: ctx.now
        })
        .where(filter),
      buildAuditInsert(db, ctx, `product.batch_${input.action}`, 'product', validIds.length)
    )
  } else if (input.action === 'update') {
    const nextCategory = input.patch.category
    if (nextCategory) {
      stmts.push(
        ...buildEnsureCategoryStatements(
          db,
          ctx.workspaceId,
          matched.map((r) => ({ name: nextCategory, itemType: r.itemType })),
          ctx.now
        )
      )
    }
    stmts.push(
      db
        .update(products)
        .set({
          ...input.patch,
          catalogVersion: sql`${products.catalogVersion} + 1`,
          updatedAt: ctx.now
        })
        .where(filter),
      buildAuditInsert(db, ctx, 'product.batch_update', 'product', validIds.length)
    )
  } else {
    stmts.push(
      db
        .update(products)
        .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
        .where(filter),
      ...buildInsertStatements(
        db,
        trash,
        matched.map((r) => ({
          workspaceId: ctx.workspaceId,
          entityType: 'product',
          entityId: r.id,
          displayName: r.name,
          snapshotJson: JSON.stringify({ id: r.id, name: r.name, sku: r.sku }),
          deletedBy: ctx.actorId,
          deletedAt: ctx.now,
          purgeAfter: ctx.purgeAfter
        }))
      ),
      buildAuditInsert(db, ctx, 'product.batch_delete', 'product', validIds.length)
    )
  }
  await runBatch(db, stmts)
  return {
    processedCount: validIds.length,
    skippedCount: input.ids.length - validIds.length,
    skippedItems: []
  }
}

export async function executePromosBatch(
  db: AppDatabase,
  ctx: BatchCtx,
  input: PromoBatchActionInput
) {
  const matched = await db
    .select({ id: promos.id, name: promos.name, code: promos.code })
    .from(promos)
    .where(
      and(
        eq(promos.workspaceId, ctx.workspaceId),
        isNull(promos.deletedAt),
        inIds(promos.id, input.ids)
      )
    )
  const validIds = matched.map((r) => r.id)
  if (validIds.length === 0)
    return { processedCount: 0, skippedCount: input.ids.length, skippedItems: [] }

  const filter = and(
    eq(promos.workspaceId, ctx.workspaceId),
    isNull(promos.deletedAt),
    inIds(promos.id, validIds)
  )
  const stmts: BatchItem<'sqlite'>[] = []

  if (input.action === 'archive' || input.action === 'unarchive') {
    const isArchive = input.action === 'archive'
    stmts.push(
      db
        .update(promos)
        .set({
          archivedAt: isArchive ? ctx.now : null,
          archivedBy: isArchive ? ctx.actorId : null,
          updatedAt: ctx.now
        })
        .where(filter),
      buildAuditInsert(db, ctx, `promo.batch_${input.action}`, 'promo', validIds.length)
    )
  } else if (input.action === 'update') {
    stmts.push(
      db.update(promos).set({ isActive: input.patch.isActive, updatedAt: ctx.now }).where(filter),
      buildAuditInsert(db, ctx, 'promo.batch_update', 'promo', validIds.length)
    )
  } else {
    stmts.push(
      db
        .update(promos)
        .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
        .where(filter),
      ...buildInsertStatements(
        db,
        trash,
        matched.map((r) => ({
          workspaceId: ctx.workspaceId,
          entityType: 'promo',
          entityId: r.id,
          displayName: r.name,
          snapshotJson: JSON.stringify({ id: r.id, name: r.name, code: r.code }),
          deletedBy: ctx.actorId,
          deletedAt: ctx.now,
          purgeAfter: ctx.purgeAfter
        }))
      ),
      buildAuditInsert(db, ctx, 'promo.batch_delete', 'promo', validIds.length)
    )
  }
  await runBatch(db, stmts)
  return {
    processedCount: validIds.length,
    skippedCount: input.ids.length - validIds.length,
    skippedItems: []
  }
}

export async function executeSuppliersBatch(
  db: AppDatabase,
  ctx: BatchCtx,
  input: SupplierBatchActionInput
) {
  const matched = await db
    .select({ id: suppliers.id, name: suppliers.name })
    .from(suppliers)
    .where(
      and(
        eq(suppliers.workspaceId, ctx.workspaceId),
        isNull(suppliers.deletedAt),
        inIds(suppliers.id, input.ids)
      )
    )
  const validIds = matched.map((r) => r.id)
  if (validIds.length === 0)
    return { processedCount: 0, skippedCount: input.ids.length, skippedItems: [] }

  const filter = and(
    eq(suppliers.workspaceId, ctx.workspaceId),
    isNull(suppliers.deletedAt),
    inIds(suppliers.id, validIds)
  )
  const stmts: BatchItem<'sqlite'>[] = []

  if (input.action === 'archive' || input.action === 'unarchive') {
    const isArchive = input.action === 'archive'
    stmts.push(
      db
        .update(suppliers)
        .set({
          archivedAt: isArchive ? ctx.now : null,
          archivedBy: isArchive ? ctx.actorId : null,
          updatedAt: ctx.now
        })
        .where(filter),
      buildAuditInsert(db, ctx, `supplier.batch_${input.action}`, 'supplier', validIds.length)
    )
  } else if (input.action === 'update') {
    stmts.push(
      db
        .update(suppliers)
        .set({ leadTimeDays: input.patch.leadTimeDays, updatedAt: ctx.now })
        .where(filter),
      buildAuditInsert(db, ctx, 'supplier.batch_update', 'supplier', validIds.length)
    )
  } else {
    stmts.push(
      db
        .update(suppliers)
        .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
        .where(filter),
      ...buildInsertStatements(
        db,
        trash,
        matched.map((r) => ({
          workspaceId: ctx.workspaceId,
          entityType: 'supplier',
          entityId: r.id,
          displayName: r.name,
          snapshotJson: JSON.stringify({ id: r.id, name: r.name }),
          deletedBy: ctx.actorId,
          deletedAt: ctx.now,
          purgeAfter: ctx.purgeAfter
        }))
      ),
      buildAuditInsert(db, ctx, 'supplier.batch_delete', 'supplier', validIds.length)
    )
  }
  await runBatch(db, stmts)
  return {
    processedCount: validIds.length,
    skippedCount: input.ids.length - validIds.length,
    skippedItems: []
  }
}
