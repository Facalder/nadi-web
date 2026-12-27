import 'server-only'
import type { WorkspaceRole } from '@/shared/enums'
import type { Permission } from '@/shared/permissions'

export type WorkspaceRoleDto = {
  id: string
  workspaceId: string
  systemKey: WorkspaceRole | null
  slug: string
  name: string
  description: string | null
  isSystem: boolean
  permissions: Permission[]
  maxPoAmountIdr: number | null
  maxDiscountPercent: number | null
  memberCount: number
  createdAt: string
  updatedAt: string
}

export type CreateRoleInput = {
  name: string
  slug?: string
  description?: string | null
  permissions: Permission[]
  maxPoAmountIdr?: number | null
  maxDiscountPercent?: number | null
}

export type UpdateRoleInput = {
  name?: string
  slug?: string
  description?: string | null
  permissions?: Permission[]
  maxPoAmountIdr?: number | null
  maxDiscountPercent?: number | null
}
