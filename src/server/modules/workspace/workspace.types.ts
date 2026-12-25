import 'server-only'
import type { BusinessType, WorkspaceRole, WorkspaceStatus } from '@/shared/enums'

export type CreateWorkspaceInput = {
  name: string
  slug?: string
  businessType: BusinessType
  timezone?: string
  currency?: string
}

export type UpdateWorkspaceInput = {
  name?: string
  businessType?: BusinessType
  timezone?: string
  address?: string
  phone?: string
  receiptFooter?: string
  logoAssetId?: string | null
}

export type WorkspaceProfilePatch = {
  name?: string
  businessType?: BusinessType
  timezone?: string
  address?: string | null
  phone?: string | null
  receiptFooter?: string | null
  logoUrl?: string | null
}

export type WorkspaceDetailDto = {
  id: string
  ownerId: string
  name: string
  slug: string
  businessType: BusinessType
  status: WorkspaceStatus
  timezone: string
  currency: string
  logoUrl: string | null
  address: string | null
  phone: string | null
  receiptFooter: string | null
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
