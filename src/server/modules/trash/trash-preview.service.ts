import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { requireActiveWorkspace, requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import { parseSpreadsheetMatrix } from '@/server/modules/imports/imports-file-parser'
import { hasPermission } from '@/shared/permissions'
import { buildSnapshotFields } from './trash-preview-fields'
import { findTrashedImport, findTrashedMedia, findUserName } from './trash-preview.repository'
import { findTrashItemById } from './trash.repository'
import type { TrashDetailDto, TrashPreviewDto, TrashPreviewTable } from './trash.types'

const PREVIEW_ROWS = 20
const PDF_TYPE = 'application/pdf'
const VIEWABLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', PDF_TYPE])

async function readImportTable(
  db: AppDatabase,
  workspaceId: string,
  importId: string,
  bucket: R2Bucket | undefined
): Promise<TrashPreviewTable | null> {
  const row = await findTrashedImport(db, workspaceId, importId)
  const object = row && bucket ? await bucket.get(row.r2ObjectKey) : null
  if (!row || !object) return null
  const ext = row.originalFilename.toLowerCase().endsWith('.xlsx') ? 'xlsx' : 'csv'
  try {
    const matrix = await parseSpreadsheetMatrix(ext, new Uint8Array(await object.arrayBuffer()))
    const [columns, ...rows] = matrix
    if (!columns) return null
    return { columns, rows: rows.slice(0, PREVIEW_ROWS), totalRows: rows.length }
  } catch (error) {
    getLogger().warn({ err: error }, 'Berkas impor di sampah tidak bisa dibaca')
    return null
  }
}

async function buildPreview(
  db: AppDatabase,
  workspace: WorkspaceAccessContext,
  item: { id: string; entityType: string; entityId: string; snapshotJson: string },
  bucket: R2Bucket | undefined
): Promise<TrashPreviewDto> {
  const base: TrashPreviewDto = {
    kind: 'fields',
    fields: buildSnapshotFields(item.snapshotJson),
    table: null,
    fileUrl: null
  }
  if (item.entityType === 'media_asset') {
    const asset = await findTrashedMedia(db, workspace.workspaceId, item.entityId)
    if (!asset || !VIEWABLE_TYPES.has(asset.mimeType)) return base
    return {
      ...base,
      kind: asset.mimeType === PDF_TYPE ? 'pdf' : 'image',
      fileUrl: `/api/v1/trash/${item.id}/file`
    }
  }
  const canReadImport = hasPermission(workspace.effectivePermissions, 'imports:manage')
  if (item.entityType === 'data_import' && canReadImport) {
    const table = await readImportTable(db, workspace.workspaceId, item.entityId, bucket)
    if (table) return { ...base, kind: 'table', table }
  }
  return base
}

async function requireTrashItem(actor: AuthActor, trashId: string, bindings: RuntimeBindings) {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const item = await findTrashItemById(db, workspace.workspaceId, trashId)
  if (!item) {
    throw new NotFoundError('Data tidak ditemukan di Tempat Sampah')
  }
  return { workspace, db, item }
}

export async function getTrashDetail(
  actor: AuthActor,
  trashId: string,
  bindings: RuntimeBindings
): Promise<TrashDetailDto> {
  const { workspace, db, item } = await requireTrashItem(actor, trashId, bindings)
  return {
    id: item.id,
    workspaceId: item.workspaceId,
    entityType: item.entityType,
    entityId: item.entityId,
    displayName: item.displayName,
    deletedBy: item.deletedBy,
    deletedByName: item.deletedBy ? await findUserName(db, item.deletedBy) : null,
    deletedAt: item.deletedAt.toISOString(),
    purgeAfter: item.purgeAfter.toISOString(),
    preview: await buildPreview(db, workspace, item, bindings.R2_BUCKET)
  }
}

export async function getTrashFile(actor: AuthActor, trashId: string, bindings: RuntimeBindings) {
  const { workspace, db, item } = await requireTrashItem(actor, trashId, bindings)
  const asset =
    item.entityType === 'media_asset'
      ? await findTrashedMedia(db, workspace.workspaceId, item.entityId)
      : null
  const object =
    asset && VIEWABLE_TYPES.has(asset.mimeType) ? await bindings.R2_BUCKET?.get(asset.r2Key) : null
  if (!asset || !object) {
    throw new NotFoundError('Berkas tidak tersedia untuk dilihat')
  }
  return {
    body: object.body,
    contentType: asset.mimeType,
    filename: asset.originalName.replaceAll(/[^\w. -]/g, '_')
  }
}
