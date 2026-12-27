import 'server-only'
import type { CursorPage } from '@/shared/api-contract'
import type { MediaAssetCategory } from '@/shared/enums'

export type MediaAssetDto = {
  id: string
  workspaceId: string
  category: MediaAssetCategory
  originalName: string
  mimeType: string
  sizeBytes: number
  url: string
  uploadedBy: string | null
  createdAt: string
}

export type MediaListResultDto = CursorPage<MediaAssetDto> & {
  totalBytes: number
  totalCount: number
}

export type ListMediaQuery = {
  category?: MediaAssetCategory
  q?: string
  cursor?: string
  limit?: number
}

export type MediaFileStream = {
  body: ReadableStream
  contentType: string
  isAttachment: boolean
  filename: string
}
