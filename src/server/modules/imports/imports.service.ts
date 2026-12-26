import 'server-only'
import { NotFoundError, ServiceUnavailableError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  computeTrashPurgeDate,
  decodeTimestampCursor,
  deriveScopedId,
  isSqlitePrimaryKeyConflict,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { dispatchNotificationSafe } from '@/server/modules/notifications/notifications.service'
import type { CursorPage } from '@/shared/api-contract'
import type { ImportType } from '@/shared/enums'
import {
  computeSha256Hex,
  detectAndValidateFileMagic,
  parseSpreadsheetMatrix
} from './imports-file-parser'
import { validateMatrixByType } from './imports-row-validator'
import {
  createImportRecordBatch,
  findImportById,
  findWorkspaceTimezone,
  listImportsCursor,
  softDeleteImportBatch
} from './imports.repository'
import type { DataImportDto, ImportRowError, ListImportsQuery } from './imports.types'

type ImportRow = NonNullable<Awaited<ReturnType<typeof findImportById>>>

function parseErrorsJson(raw: string | null): ImportRowError[] {
  if (!raw) {
    return []
  }
  try {
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as ImportRowError[]) : []
  } catch {
    return []
  }
}

function mapImportDto(row: ImportRow): DataImportDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    uploadedBy: row.uploadedBy,
    importType: row.importType,
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    fileSizeBytes: row.fileSizeBytes,
    isSynthetic: row.isSynthetic,
    status: row.status,
    totalRows: row.totalRows,
    importedRows: row.importedRows,
    failedRows: row.failedRows,
    errors: parseErrorsJson(row.errorSummaryJson),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

function requireR2(bindings: RuntimeBindings): R2Bucket {
  if (!bindings.R2_BUCKET) {
    throw new ServiceUnavailableError('Storage R2_BUCKET belum terkonfigurasi')
  }
  return bindings.R2_BUCKET
}

export async function listWorkspaceImports(
  actor: AuthActor,
  query: ListImportsQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<DataImportDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listImportsCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    importType: query.importType,
    status: query.status,
    cursorCreatedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  return { ...page, items: page.items.map(mapImportDto) }
}

export async function getWorkspaceImport(
  actor: AuthActor,
  importId: string,
  bindings: RuntimeBindings
): Promise<DataImportDto> {
  const workspace = requireActiveWorkspace(actor)
  const row = await findImportById(requireDb(bindings), workspace.workspaceId, importId)
  if (!row) {
    throw new NotFoundError('Riwayat impor tidak ditemukan')
  }
  return mapImportDto(row)
}

export async function uploadWorkspaceImport(
  actor: AuthActor,
  params: {
    filename: string
    claimedMime: string
    bytes: Uint8Array
    importType: ImportType
    isSynthetic: boolean
    idempotencyKey?: string | null
  },
  bindings: RuntimeBindings,
  requestId?: string
): Promise<DataImportDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const r2 = requireR2(bindings)

  const importId = params.idempotencyKey
    ? await deriveScopedId(`imp:${workspace.workspaceId}`, params.idempotencyKey)
    : crypto.randomUUID()

  if (params.idempotencyKey) {
    const existing = await findImportById(db, workspace.workspaceId, importId)
    if (existing) {
      return mapImportDto(existing)
    }
  }

  const format = detectAndValidateFileMagic(params.filename, params.claimedMime, params.bytes)
  const [sha256, timezone, matrix] = await Promise.all([
    computeSha256Hex(params.bytes),
    findWorkspaceTimezone(db, workspace.workspaceId),
    parseSpreadsheetMatrix(format.ext, params.bytes)
  ])
  const validation = validateMatrixByType(params.importType, matrix, timezone)
  const hasErrors = validation.errors.length > 0 || validation.validRows.length === 0
  const status = hasErrors ? 'failed' : 'validated'

  const r2ObjectKey = `imports/${workspace.workspaceId}/${crypto.randomUUID()}.${format.ext}`
  await r2.put(r2ObjectKey, params.bytes, {
    httpMetadata: { contentType: format.mimeType }
  })

  try {
    await createImportRecordBatch(db, {
      id: importId,
      workspaceId: workspace.workspaceId,
      uploadedBy: actor.userId,
      importType: params.importType,
      originalFilename: params.filename.slice(0, 120),
      r2ObjectKey,
      fileSha256: sha256,
      mimeType: format.mimeType,
      fileSizeBytes: params.bytes.byteLength,
      isSynthetic: params.isSynthetic,
      status,
      totalRows: validation.totalRows,
      failedRows: validation.errors.length,
      errorSummaryJson: validation.errors.length > 0 ? JSON.stringify(validation.errors) : null,
      actorRole: workspace.roleSlug,
      requestId,
      now: new Date()
    })
  } catch (error) {
    if (params.idempotencyKey && isSqlitePrimaryKeyConflict(error)) {
      const existing = await findImportById(db, workspace.workspaceId, importId)
      if (existing) {
        return mapImportDto(existing)
      }
    }
    throw error
  }

  await bumpModuleCache('imports', bindings)
  await dispatchNotificationSafe(
    {
      eventKey: 'import.completed',
      workspaceId: workspace.workspaceId,
      importId,
      filename: params.filename.slice(0, 120),
      status,
      totalRows: validation.totalRows,
      failedRows: validation.errors.length,
      requestId
    },
    bindings
  )
  return getWorkspaceImport(actor, importId, bindings)
}

export async function downloadWorkspaceImportFile(
  actor: AuthActor,
  importId: string,
  bindings: RuntimeBindings
): Promise<{ filename: string; bytes: ArrayBuffer }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const r2 = requireR2(bindings)
  const row = await findImportById(db, workspace.workspaceId, importId)
  if (!row) {
    throw new NotFoundError('Berkas impor tidak ditemukan')
  }
  const obj = await r2.get(row.r2ObjectKey)
  if (!obj) {
    throw new NotFoundError('Objek berkas di R2 tidak ditemukan')
  }
  return { filename: row.originalFilename, bytes: await obj.arrayBuffer() }
}

export async function deleteWorkspaceImport(
  actor: AuthActor,
  importId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; importId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findImportById(db, workspace.workspaceId, importId)
  if (!existing) {
    throw new NotFoundError('Riwayat impor tidak ditemukan')
  }
  const now = new Date()
  await softDeleteImportBatch(db, {
    importId,
    workspaceId: workspace.workspaceId,
    displayName: existing.originalFilename,
    snapshotJson: JSON.stringify({
      id: existing.id,
      r2ObjectKey: existing.r2ObjectKey,
      originalFilename: existing.originalFilename
    }),
    purgeAfter: computeTrashPurgeDate(now),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpModuleCache('imports', bindings)
  return { deleted: true, importId }
}
