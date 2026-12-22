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
