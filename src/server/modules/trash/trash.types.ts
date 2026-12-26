import 'server-only'
import type { TrashEntityType } from '@/shared/enums'

export type TrashItemDto = {
  id: string
  workspaceId: string | null
  entityType: string
  entityId: string
  displayName: string
  deletedBy: string | null
  deletedAt: string
  purgeAfter: string
}

export type TrashPreviewField = {
  label: string
  value: string
}

export type TrashPreviewTable = {
  columns: string[]
  rows: string[][]
  totalRows: number
}

export type TrashPreviewDto = {
  kind: 'image' | 'pdf' | 'table' | 'fields'
  fields: TrashPreviewField[]
  table: TrashPreviewTable | null
  fileUrl: string | null
}

export type TrashDetailDto = TrashItemDto & {
  deletedByName: string | null
  preview: TrashPreviewDto
}

export type ListTrashQuery = {
  cursor?: string
  limit?: number
  entityType?: TrashEntityType
}

export type RestoreTrashResultDto = {
  restored: true
  trashId: string
  entityType: string
  entityId: string
}

export type PurgeTrashResultDto = {
  purged: true
  trashId: string
  entityType: string
  entityId: string
  r2ObjectDeleted: boolean
}

export type PurgeExpiredTrashResultDto = {
  purgedCount: number
  skippedCount: number
}
