import 'server-only'
import { BadRequestError, NotFoundError, ServiceUnavailableError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { MediaAssetCategory } from '@/shared/enums'
import { API_ROUTES } from '@/shared/routes'
import {
  findMediaAssetById,
  getMediaUsageSummary,
  insertMediaAsset,
  listMediaAssetsCursor,
  softDeleteMediaAssetBatch,
  type MediaAssetRow
} from './media.repository'
import type {
  ListMediaQuery,
  MediaAssetDto,
  MediaFileStream,
  MediaListResultDto
} from './media.types'

const MAX_IMAGE_BYTES = 2 * 1024 * 1024
const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024

type DetectedFile = {
  ext: 'jpg' | 'png' | 'webp' | 'pdf'
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf'
  isImage: boolean
}

function detectFileMagicBytes(bytes: Uint8Array): DetectedFile | null {
  if (bytes.length < 12) return null
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg', isImage: true }
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: 'png', mimeType: 'image/png', isImage: true }
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', mimeType: 'image/webp', isImage: true }
  }
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return { ext: 'pdf', mimeType: 'application/pdf', isImage: false }
  }
  return null
}

function requireR2(bindings: RuntimeBindings): R2Bucket {
  if (!bindings.R2_BUCKET) {
    throw new ServiceUnavailableError('Penyimpanan berkas R2 belum terkonfigurasi')
  }
  return bindings.R2_BUCKET
}

function sanitizeDisplayName(name: string, ext: string): string {
  const cleaned = name
    .replaceAll(/[\r\n\0/\\]+/g, ' ')
    .trim()
    .slice(0, 120)
  return cleaned.length > 0 ? cleaned : `berkas.${ext}`
}

function toMediaAssetDto(row: MediaAssetRow): MediaAssetDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    category: row.category as MediaAssetCategory,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    url: `/api/v1${API_ROUTES.MEDIA}/${row.id}/file`,
    uploadedBy: row.uploadedBy,
    createdAt: row.createdAt.toISOString()
  }
}

export async function uploadWorkspaceMedia(
  actor: AuthActor,
  file: File,
  category: MediaAssetCategory,
  bindings: RuntimeBindings
): Promise<MediaAssetDto> {
  const workspace = requireActiveWorkspace(actor)
  const bucket = requireR2(bindings)
  const db = requireDb(bindings)

  if (file.size <= 0) {
    throw new BadRequestError('Berkas tidak boleh kosong')
  }

  const allowPdf = category === 'cashflow_receipt' || category === 'document'
  const maxBytes = allowPdf ? MAX_DOCUMENT_BYTES : MAX_IMAGE_BYTES
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024))
    throw new BadRequestError(`Ukuran berkas maksimal ${maxMb} MB`, 'PAYLOAD_TOO_LARGE')
  }

  const buffer = await file.arrayBuffer()
  const detected = detectFileMagicBytes(new Uint8Array(buffer))
  if (!detected || (!detected.isImage && !allowPdf)) {
    const allowedLabel = allowPdf ? 'JPG, PNG, WebP, atau PDF' : 'JPG, PNG, atau WebP'
    throw new BadRequestError(`Format berkas harus ${allowedLabel}`)
  }

  const id = crypto.randomUUID()
  const r2Key = `workspaces/${workspace.workspaceId}/media/${category}/${id}.${detected.ext}`
  const originalName = sanitizeDisplayName(file.name, detected.ext)
  const now = new Date()

  await bucket.put(r2Key, buffer, {
    httpMetadata: {
      contentType: detected.mimeType,
      cacheControl: 'private, max-age=86400'
    }
  })

  await insertMediaAsset(db, {
    id,
    workspaceId: workspace.workspaceId,
    r2Key,
    category,
    originalName,
    mimeType: detected.mimeType,
    sizeBytes: file.size,
    uploadedBy: actor.userId,
    now
  })

  await bumpModuleCache('media', bindings)
  return {
    id,
    workspaceId: workspace.workspaceId,
    category,
    originalName,
    mimeType: detected.mimeType,
    sizeBytes: file.size,
    url: `/api/v1${API_ROUTES.MEDIA}/${id}/file`,
    uploadedBy: actor.userId,
    createdAt: now.toISOString()
  }
}

export async function listWorkspaceMedia(
  actor: AuthActor,
  query: ListMediaQuery,
  bindings: RuntimeBindings
): Promise<MediaListResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null

  const [rows, summary] = await Promise.all([
    listMediaAssetsCursor(db, {
      workspaceId: workspace.workspaceId,
      category: query.category,
      q: query.q,
      cursorCreatedAt: cursor?.timestamp,
      cursorId: cursor?.id,
      limit
    }),
    getMediaUsageSummary(db, workspace.workspaceId)
  ])

  const page = buildCursorPage(rows, limit, (row) => ({
    timestamp: row.createdAt,
    id: row.id
  }))

  return {
    ...page,
    items: page.items.map(toMediaAssetDto),
    totalBytes: summary.totalBytes,
    totalCount: summary.totalCount
  }
}

export async function getWorkspaceMediaFile(
  actor: AuthActor,
  id: string,
  bindings: RuntimeBindings
): Promise<MediaFileStream> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const asset = await findMediaAssetById(db, workspace.workspaceId, id)
  if (!asset) {
    throw new NotFoundError('Berkas media tidak ditemukan')
  }
  const bucket = requireR2(bindings)
  const object = await bucket.get(asset.r2Key)
  if (!object) {
    throw new NotFoundError('Objek berkas tidak ditemukan di penyimpanan')
  }
  const contentType = object.httpMetadata?.contentType ?? asset.mimeType
  return {
    body: object.body,
    contentType,
    isAttachment: !contentType.startsWith('image/'),
    filename: asset.originalName
  }
}

export async function resolveWorkspaceLogoUrl(
  workspaceId: string,
  assetId: string,
  bindings: RuntimeBindings
): Promise<string> {
  const asset = await findMediaAssetById(requireDb(bindings), workspaceId, assetId)
  if (!asset) {
    throw new NotFoundError('Berkas logo tidak ditemukan')
  }
  if (asset.category !== 'workspace_logo') {
    throw new BadRequestError('Berkas ini bukan logo toko', 'INVALID_LOGO_ASSET')
  }
  return toMediaAssetDto(asset).url
}

export async function deleteWorkspaceMedia(
  actor: AuthActor,
  id: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; id: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const asset = await findMediaAssetById(db, workspace.workspaceId, id)
  if (!asset) {
    throw new NotFoundError('Berkas media tidak ditemukan')
  }
  await softDeleteMediaAssetBatch(db, {
    asset,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await bumpModuleCache('media', bindings)
  return { deleted: true, id }
}
