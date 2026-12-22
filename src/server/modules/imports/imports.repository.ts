import 'server-only'
import { and, desc, eq, isNull, lt, or } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, dataImports, products, trash, workspaces } from '@/server/db/schema'
import type { ImportStatus, ImportType } from '@/shared/enums'

const IMPORT_FIELDS = {
  id: dataImports.id,
  workspaceId: dataImports.workspaceId,
  uploadedBy: dataImports.uploadedBy,
  importType: dataImports.importType,
  originalFilename: dataImports.originalFilename,
  r2ObjectKey: dataImports.r2ObjectKey,
  fileSha256: dataImports.fileSha256,
  mimeType: dataImports.mimeType,
  fileSizeBytes: dataImports.fileSizeBytes,
  isSynthetic: dataImports.isSynthetic,
  status: dataImports.status,
  totalRows: dataImports.totalRows,
  importedRows: dataImports.importedRows,
  failedRows: dataImports.failedRows,
  errorSummaryJson: dataImports.errorSummaryJson,
  createdAt: dataImports.createdAt,
  updatedAt: dataImports.updatedAt
}

export async function listImportsCursor(
  db: AppDatabase,
  params: {
    workspaceId: string
    importType?: ImportType
    status?: ImportStatus
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
) {
  const conditions = [
    eq(dataImports.workspaceId, params.workspaceId),
    isNull(dataImports.deletedAt)
  ]
  if (params.importType) {
    conditions.push(eq(dataImports.importType, params.importType))
  }
  if (params.status) {
    conditions.push(eq(dataImports.status, params.status))
  }
  if (params.cursorCreatedAt && params.cursorId) {
    const f = or(
      lt(dataImports.createdAt, params.cursorCreatedAt),
      and(eq(dataImports.createdAt, params.cursorCreatedAt), lt(dataImports.id, params.cursorId))
    )
    if (f) {
      conditions.push(f)
    }
  }
  return db
    .select(IMPORT_FIELDS)
    .from(dataImports)
    .where(and(...conditions))
    .orderBy(desc(dataImports.createdAt), desc(dataImports.id))
    .limit(params.limit + 1)
}

export async function findImportById(db: AppDatabase, workspaceId: string, importId: string) {
  const rows = await db
    .select(IMPORT_FIELDS)
    .from(dataImports)
    .where(
      and(
        eq(dataImports.id, importId),
        eq(dataImports.workspaceId, workspaceId),
        isNull(dataImports.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function findWorkspaceTimezone(db: AppDatabase, workspaceId: string): Promise<string> {
  const rows = await db
    .select({ timezone: workspaces.timezone })
    .from(workspaces)
    .where(and(eq(workspaces.id, workspaceId), isNull(workspaces.deletedAt)))
    .limit(1)
  return rows[0]?.timezone ?? 'Asia/Jakarta'
}

export async function listActiveProductsForLookup(db: AppDatabase, workspaceId: string) {
  return db
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      costPriceIdr: products.costPriceIdr
    })
    .from(products)
    .where(and(eq(products.workspaceId, workspaceId), isNull(products.deletedAt)))
}

export async function createImportRecordBatch(
  db: AppDatabase,
  params: {
    id: string
    workspaceId: string
    uploadedBy: string
    importType: ImportType
    originalFilename: string
    r2ObjectKey: string
    fileSha256: string
    mimeType: string
    fileSizeBytes: number
    isSynthetic: boolean
    status: ImportStatus
    totalRows: number
    failedRows: number
    errorSummaryJson: string | null
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  await db.batch([
    db.insert(dataImports).values({
      id: params.id,
      workspaceId: params.workspaceId,
      uploadedBy: params.uploadedBy,
      importType: params.importType,
      originalFilename: params.originalFilename,
      r2ObjectKey: params.r2ObjectKey,
      fileSha256: params.fileSha256,
      mimeType: params.mimeType,
      fileSizeBytes: params.fileSizeBytes,
      isSynthetic: params.isSynthetic,
      status: params.status,
      totalRows: params.totalRows,
      importedRows: 0,
      failedRows: params.failedRows,
      errorSummaryJson: params.errorSummaryJson,
      createdAt: params.now,
      updatedAt: params.now
    }),
    db.insert(auditLogs).values({
      workspaceId: params.workspaceId,
      requestId: params.requestId ?? null,
      eventCategory: 'pos',
      action: 'data_import_uploaded',
      entityType: 'data_import',
      entityId: params.id,
      actorId: params.uploadedBy,
      actorRole: params.actorRole,
      executionStatus: params.status === 'failed' ? 'validation_failed' : 'success',
      occurredAt: params.now
    })
  ])
}

export async function softDeleteImportBatch(
  db: AppDatabase,
  params: {
    importId: string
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
      .update(dataImports)
      .set({ deletedAt: params.now, deletedBy: params.actorId, updatedAt: params.now })
      .where(
        and(
          eq(dataImports.id, params.importId),
          eq(dataImports.workspaceId, params.workspaceId),
          isNull(dataImports.deletedAt)
        )
      ),
    db.insert(trash).values({
      workspaceId: params.workspaceId,
      entityType: 'data_import',
      entityId: params.importId,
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
      action: 'data_import_soft_deleted',
      entityType: 'data_import',
      entityId: params.importId,
      actorId: params.actorId,
      actorRole: params.actorRole,
      executionStatus: 'success',
      occurredAt: params.now
    })
  ])
}
