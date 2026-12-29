import 'server-only'
import { BadRequestError, NotFoundError, ServiceUnavailableError } from '@/server/api/errors'
import { requireActiveWorkspace } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { getPublicEnv, mbToBytes } from '@/shared/env'
import { API_ROUTES } from '@/shared/routes'

const SAFE_MEDIA_FILENAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/

type DetectedImage = {
  ext: 'jpg' | 'png' | 'webp'
  contentType: 'image/jpeg' | 'image/png' | 'image/webp'
}

function detectImageMagicBytes(bytes: Uint8Array): DetectedImage | null {
  if (bytes.length < 12) return null
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' }
  }
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { ext: 'png', contentType: 'image/png' }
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
    return { ext: 'webp', contentType: 'image/webp' }
  }
  return null
}

function requireR2(bindings: RuntimeBindings): R2Bucket {
  if (!bindings.R2_BUCKET) {
    throw new ServiceUnavailableError('Penyimpanan gambar R2 belum terkonfigurasi')
  }
  return bindings.R2_BUCKET
}

export async function uploadWorkspaceProductImage(
  actor: AuthActor,
  file: File,
  bindings: RuntimeBindings
): Promise<{ imageUrl: string }> {
  const workspace = requireActiveWorkspace(actor)
  const bucket = requireR2(bindings)
  if (file.size <= 0) {
    throw new BadRequestError('Berkas gambar kosong')
  }
  const maxImageMb = getPublicEnv().NEXT_PUBLIC_MAX_IMAGE_UPLOAD_MB
  if (file.size > mbToBytes(maxImageMb)) {
    throw new BadRequestError(`Ukuran gambar maksimal ${maxImageMb} MB`, 'PAYLOAD_TOO_LARGE')
  }
  const buffer = await file.arrayBuffer()
  const detected = detectImageMagicBytes(new Uint8Array(buffer))
  if (!detected) {
    throw new BadRequestError('Format gambar harus JPG, PNG, atau WebP')
  }
  const filename = `${crypto.randomUUID()}.${detected.ext}`
  const key = `workspaces/${workspace.workspaceId}/products/${filename}`
  await bucket.put(key, buffer, {
    httpMetadata: {
      contentType: detected.contentType,
      cacheControl: 'private, max-age=86400'
    }
  })
  return { imageUrl: `/api/v1${API_ROUTES.CATALOG}/media/${filename}` }
}

export async function getWorkspaceProductImage(
  actor: AuthActor,
  filename: string,
  bindings: RuntimeBindings
): Promise<{ body: ReadableStream; contentType: string }> {
  const workspace = requireActiveWorkspace(actor)
  if (!SAFE_MEDIA_FILENAME.test(filename)) {
    throw new NotFoundError('Gambar produk tidak ditemukan')
  }
  const bucket = requireR2(bindings)
  const key = `workspaces/${workspace.workspaceId}/products/${filename}`
  const object = await bucket.get(key)
  if (!object) {
    throw new NotFoundError('Gambar produk tidak ditemukan')
  }
  const contentType =
    object.httpMetadata?.contentType ??
    (filename.endsWith('.png')
      ? 'image/png'
      : filename.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg')
  return { body: object.body, contentType }
}
