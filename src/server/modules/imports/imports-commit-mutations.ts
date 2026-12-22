import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import type { AppDatabase } from '@/server/db/client'
import { cashflowEntries, customers, products, stockMovements } from '@/server/db/schema'
import { buildCommitMetaStatements } from './imports-tx-commit'
import type { ParsedCustomerRow, ParsedExpenseRow, ParsedProductRow } from './imports.types'

export async function commitProductImportBatch(
  db: AppDatabase,
  params: {
    importId: string
    workspaceId: string
    rows: ParsedProductRow[]
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const withIds = params.rows.map((row) => ({ ...row, id: crypto.randomUUID() }))
  const stmts: BatchItem<'sqlite'>[] = [
    ...withIds.map((row) =>
      db.insert(products).values({
        id: row.id,
        workspaceId: params.workspaceId,
        sku: row.sku,
        name: row.name,
        category: row.category,
        itemType: row.itemType,
        unit: row.unit,
        requiresKitchen: row.requiresKitchen,
        sellPriceIdr: row.sellPriceIdr,
        costPriceIdr: row.costPriceIdr,
        stockQty: row.stockQty,
        minStockThreshold: row.minStockThreshold,
        isActive: true,
        createdAt: params.now,
        updatedAt: params.now
      })
    ),
    ...withIds
      .filter((row) => row.stockQty !== 0)
      .map((row) =>
        db.insert(stockMovements).values({
          workspaceId: params.workspaceId,
          productId: row.id,
          movementType: 'import_seed',
          qtyDelta: row.stockQty,
          qtyAfter: row.stockQty,
          referenceType: 'data_import',
          referenceId: params.importId,
          actorId: params.actorId,
          createdAt: params.now
        })
      ),
    ...buildCommitMetaStatements(db, {
      importId: params.importId,
      workspaceId: params.workspaceId,
      importedRows: params.rows.length,
      actorId: params.actorId,
      actorRole: params.actorRole,
      requestId: params.requestId,
      now: params.now
    })
  ]
  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}

export async function commitCustomerImportBatch(
  db: AppDatabase,
  params: {
    importId: string
    workspaceId: string
    rows: ParsedCustomerRow[]
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    db.insert(customers).values(
      params.rows.map((row) => ({
        workspaceId: params.workspaceId,
        maskCode: `PLG-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
        fullName: row.fullName,
        phone: row.phone,
        email: row.email,
        address: row.address,
        createdAt: params.now,
        updatedAt: params.now
      }))
    ),
    ...buildCommitMetaStatements(db, {
      importId: params.importId,
      workspaceId: params.workspaceId,
      importedRows: params.rows.length,
      actorId: params.actorId,
      actorRole: params.actorRole,
      requestId: params.requestId,
      now: params.now
    })
  ]
  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}

export async function commitExpenseImportBatch(
  db: AppDatabase,
  params: {
    importId: string
    workspaceId: string
    entrySource: 'csv_import' | 'excel_import'
    rows: ParsedExpenseRow[]
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const stmts: BatchItem<'sqlite'>[] = [
    db.insert(cashflowEntries).values(
      params.rows.map((row) => ({
        workspaceId: params.workspaceId,
        entryType: 'expense' as const,
        category: row.category,
        description: row.description,
        amountIdr: row.amountIdr,
        occurredAt: row.occurredAt,
        entrySource: params.entrySource,
        importBatchId: params.importId,
        createdBy: params.actorId,
        createdAt: params.now,
        updatedAt: params.now
      }))
    ),
    ...buildCommitMetaStatements(db, {
      importId: params.importId,
      workspaceId: params.workspaceId,
      importedRows: params.rows.length,
      actorId: params.actorId,
      actorRole: params.actorRole,
      requestId: params.requestId,
      now: params.now
    })
  ]
  const [first, ...rest] = stmts
  await db.batch([first, ...rest])
}
