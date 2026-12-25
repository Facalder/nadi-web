import type { MediaAssetCategory } from '@/shared/enums'

export type MediaAsset = {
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

export type MediaListResult = {
  items: MediaAsset[]
  nextCursor: string | null
  hasMore: boolean
  totalBytes: number
  totalCount: number
}

export type MediaListParams = {
  category?: MediaAssetCategory
  q?: string
  cursor?: string
  limit?: number
}
