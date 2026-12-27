import 'server-only'
import type { BusinessType, WorkspaceRole, WorkspaceStatus } from '@/shared/enums'

export type CreateWorkspaceInput = {
  name: string
  slug?: string
  businessType: BusinessType
  businessTypeLabel?: string
  timezone?: string
  currency?: string
}

export type UpdateWorkspaceInput = {
  name?: string
  businessType?: BusinessType
  businessTypeLabel?: string
  timezone?: string
  address?: string
  phone?: string
  receiptFooter?: string
  taxRateBps?: number
  serviceRateBps?: number
  logoAssetId?: string | null
}

export type WorkspaceProfilePatch = {
  name?: string
  businessType?: BusinessType
  businessTypeLabel?: string | null
  timezone?: string
  address?: string | null
  phone?: string | null
  receiptFooter?: string | null
  taxRateBps?: number
  serviceRateBps?: number
  logoUrl?: string | null
}

export type WorkspaceDetailDto = {
  id: string
  ownerId: string
  name: string
  slug: string
  businessType: BusinessType
  businessTypeLabel: string | null
  status: WorkspaceStatus
  timezone: string
  currency: string
  logoUrl: string | null
  address: string | null
  phone: string | null
  receiptFooter: string | null
  taxRateBps: number
  serviceRateBps: number
  createdAt: string
}

export type SeededSystemRoleDto = {
  id: string
  systemKey: WorkspaceRole | null
  slug: string
  name: string
  isSystem: boolean
}

export type CreateWorkspaceResult = {
  workspace: WorkspaceDetailDto
  roles: SeededSystemRoleDto[]
}

export type DeleteWorkspaceInput = {
  workspaceName: string
  code: string
}

export type DeletionCodeResult = {
  sentTo: string
  resendInSeconds: number
}

export type DeletedWorkspaceDto = {
  id: string
  name: string
  businessType: BusinessType
  businessTypeLabel: string | null
  deletedAt: string
  restoreUntil: string
}
