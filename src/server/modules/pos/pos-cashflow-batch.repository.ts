import 'server-only'
import { and, eq, isNull } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import { buildInsertStatements, inIds } from '@/server/db/bulk-statements'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, cashflowEntries, trash } from '@/server/db/schema'
import type { BatchActionResult, CashflowBatchActionInput } from '@/shared/batch-schemas'

export async function executeCashflowBatch(
  db: AppDatabase,
  ctx: { workspaceId: string; actorId: string; actorRole: string; now: Date; purgeAfter: Date },
  input: CashflowBatchActionInput
): Promise<BatchActionResult> {
  const matched = await db
    .select({
      id: cashflowEntries.id,
      description: cashflowEntries.description,
      amountIdr: cashflowEntries.amountIdr,
      entrySource: cashflowEntries.entrySource,
      purchaseOrderId: cashflowEntries.purchaseOrderId
    })
    .from(cashflowEntries)
    .where(
      and(
        eq(cashflowEntries.workspaceId, ctx.workspaceId),
        isNull(cashflowEntries.deletedAt),
        inIds(cashflowEntries.id, input.ids)
      )
    )

  const eligible = matched.filter((r) => r.entrySource === 'manual' && !r.purchaseOrderId)
  const skippedItems = matched
    .filter((r) => r.entrySource !== 'manual' || Boolean(r.purchaseOrderId))
    .map((r) => ({
      id: r.id,
      name: r.description,
      reason: 'Catatan otomatis dari Belanja Stok tidak bisa diubah atau dihapus massal'
    }))

  const validIds = eligible.map((r) => r.id)
  if (validIds.length === 0) {
    return {
      processedCount: 0,
      skippedCount: input.ids.length,
      skippedItems
    }
  }

  const filter = and(
    eq(cashflowEntries.workspaceId, ctx.workspaceId),
    isNull(cashflowEntries.deletedAt),
    inIds(cashflowEntries.id, validIds)
  )
  const stmts: BatchItem<'sqlite'>[] = []

  if (input.action === 'update') {
    stmts.push(
      db
        .update(cashflowEntries)
        .set({ category: input.patch.category, updatedAt: ctx.now })
        .where(filter)
    )
  } else {
    stmts.push(
      db
        .update(cashflowEntries)
        .set({ deletedAt: ctx.now, deletedBy: ctx.actorId, updatedAt: ctx.now })
        .where(filter),
      ...buildInsertStatements(
        db,
        trash,
        eligible.map((r) => ({
          workspaceId: ctx.workspaceId,
          entityType: 'cashflow_entry',
          entityId: r.id,
          displayName: r.description,
          snapshotJson: JSON.stringify({
            id: r.id,
            description: r.description,
            amountIdr: r.amountIdr
          }),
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
      action: `cashflow.batch_${input.action}`,
      entityType: 'cashflow_entry',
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
    skippedItems
  }
}
