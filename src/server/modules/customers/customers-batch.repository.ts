import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildInsertStatements, inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, customers, trash } from '@/server/db/schema'
import type { CustomerBatchActionInput } from '@/shared/batch-schemas'

export async function executeCustomersBatch(
  db: AppDatabase,
  ctx: { workspaceId: string; actorId: string; actorRole: string; now: Date; purgeAfter: Date },
  input: CustomerBatchActionInput
) {
  const matched = await db
    .select({ id: customers.id, fullName: customers.fullName, maskCode: customers.maskCode })
    .from(customers)
    .where(
      and(
        eq(customers.workspaceId, ctx.workspaceId),
        isNull(customers.deletedAt),
        inIds(customers.id, input.ids)
      )
    )
  const validIds = matched.map((r) => r.id)
  if (validIds.length === 0)
    return { processedCount: 0, skippedCount: input.ids.length, skippedItems: [] }

  const filter = and(
    eq(customers.workspaceId, ctx.workspaceId),
    isNull(customers.deletedAt),
    inIds(customers.id, validIds)
  )
  const stmts: BatchItem<'sqlite'>[] = []

  if (input.action === 'archive' || input.action === 'unarchive') {
    const isArchive = input.action === 'archive'
    stmts.push(
      db
        .update(customers)
        .set({
          archivedAt: isArchive ? ctx.now : null,
          archivedBy: isArchive ? ctx.actorId : null,
          updatedAt: ctx.now
        })
        .where(filter)
    )
  } else if (input.action === 'update') {
    stmts.push(
      db
        .update(customers)
        .set({ ...input.patch, updatedAt: ctx.now })
        .where(filter)
    )
  } else {
    stmts.push(
      db
        .update(customers)
        .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
        .where(filter),
      ...buildInsertStatements(
        db,
        trash,
        matched.map((r) => ({
          workspaceId: ctx.workspaceId,
          entityType: 'customer',
          entityId: r.id,
          displayName: r.fullName,
          snapshotJson: JSON.stringify({ id: r.id, fullName: r.fullName, maskCode: r.maskCode }),
          deletedBy: ctx.actorId,
          deletedAt: ctx.now,
          purgeAfter: ctx.purgeAfter
        }))
      )
    )
  }
  stmts.push(
    db.insert(auditLogs).values({
      workspaceId: ctx.workspaceId,
      eventCategory: input.action === 'delete' ? 'trash' : 'pos',
      action: `customer.batch_${input.action}`,
      entityType: 'customer',
      entityId: `batch:${validIds.length}`,
      actorId: ctx.actorId,
      actorRole: ctx.actorRole,
      executionStatus: 'executed',
      occurredAt: ctx.now
    })
  )
  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
  return {
    processedCount: validIds.length,
    skippedCount: input.ids.length - validIds.length,
    skippedItems: []
  }
}
