import 'server-only'
import { and, eq, sql } from 'drizzle-orm'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import {
  auditLogs,
  dailySalesRollups,
  dataImports,
  posTransactionItems,
  posTransactions,
  workspaceAiPolicies
} from '@/server/db/schema'
import type { ParsedTransactionRow } from './imports.types'

export function buildCommitMetaStatements(
  db: AppDatabase,
  params: {
    importId: string
    workspaceId: string
    importedRows: number
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): BatchItem<'sqlite'>[] {
  return [
    db
      .update(dataImports)
      .set({
        status: 'committed',
        importedRows: params.importedRows,
        updatedAt: params.now
      })
      .where(
        and(eq(dataImports.id, params.importId), eq(dataImports.workspaceId, params.workspaceId))
      ),
    db
      .update(workspaceAiPolicies)
      .set({ lastDataMutatedAt: params.now, updatedAt: params.now })
      .where(eq(workspaceAiPolicies.workspaceId, params.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'data_import_committed',
      entityType: 'data_import',
      entityId: params.importId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ]
}

export async function commitTransactionImportBatch(
  db: AppDatabase,
  params: {
    importId: string
    workspaceId: string
    entrySource: 'csv_import' | 'excel_import'
    rows: Array<
      ParsedTransactionRow & { productId: string; productName: string; unitCostIdr: number }
    >
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = []
  for (const row of params.rows) {
    const txId = crypto.randomUUID()
    const totalIdr = row.qty * row.unitPriceIdr
    const cogsIdr = row.qty * row.unitCostIdr
    const receiptNo = row.receiptNo
      ? `${row.receiptNo}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`
      : `IMP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    stmts.push(
      db.insert(posTransactions).values({
        id: txId,
        workspaceId: params.workspaceId,
        receiptNo,
        cashierId: params.actorId,
        orderType: 'retail',
        fulfillmentStatus: 'completed',
        paymentMethod: row.paymentMethod,
        subtotalIdr: totalIdr,
        discountIdr: 0,
        totalIdr,
        amountPaidIdr: totalIdr,
        changeIdr: 0,
        status: 'completed',
        entrySource: params.entrySource,
        importBatchId: params.importId,
        transactedAt: row.transactedAt,
        createdAt: params.now,
        updatedAt: params.now
      }),
      db.insert(posTransactionItems).values({
        workspaceId: params.workspaceId,
        transactionId: txId,
        productId: row.productId,
        productNameSnapshot: row.productName,
        qty: row.qty,
        unitPriceIdr: row.unitPriceIdr,
        unitCostIdr: row.unitCostIdr,
        discountIdr: 0,
        lineTotalIdr: totalIdr,
        createdAt: params.now
      }),
      db
        .insert(dailySalesRollups)
        .values({
          workspaceId: params.workspaceId,
          businessDate: row.businessDate,
          productId: row.productId,
          unitsSold: row.qty,
          grossRevenueIdr: totalIdr,
          discountIdr: 0,
          netRevenueIdr: totalIdr,
          cogsIdr,
          txCount: 1,
          updatedAt: params.now
        })
        .onConflictDoUpdate({
          target: [
            dailySalesRollups.workspaceId,
            dailySalesRollups.businessDate,
            dailySalesRollups.productId
          ],
          set: {
            unitsSold: sql`${dailySalesRollups.unitsSold} + ${row.qty}`,
            grossRevenueIdr: sql`${dailySalesRollups.grossRevenueIdr} + ${totalIdr}`,
            netRevenueIdr: sql`${dailySalesRollups.netRevenueIdr} + ${totalIdr}`,
            cogsIdr: sql`${dailySalesRollups.cogsIdr} + ${cogsIdr}`,
            txCount: sql`${dailySalesRollups.txCount} + 1`,
            updatedAt: params.now
          }
        })
    )
  }

  stmts.push(
    ...buildCommitMetaStatements(db, {
      importId: params.importId,
      workspaceId: params.workspaceId,
      importedRows: params.rows.length,
      actorId: params.actorId,
      actorRole: params.actorRole,
      requestId: params.requestId,
      now: params.now
    })
  )
  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}
