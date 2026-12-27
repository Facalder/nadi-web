import type { WorkspaceRole } from '@/shared/enums'
import type { MemberPermissionOverrides, Permission } from '@/shared/permissions'

export type MemberItem = {
  id: string
  userId: string
  name: string
  email: string
  emailVerified: boolean
  mustChangePassword: boolean
  provisionedBy: string | null
  roleId: string
  roleSlug: string
  roleName: string
  systemKey: WorkspaceRole | null
  employeeCode: string | null
  jobTitle: string | null
  extraPermissions: MemberPermissionOverrides
  effectivePermissions: Permission[]
  isActive: boolean
  joinedAt: string
}

export type RoleItem = {
  id: string
  systemKey: WorkspaceRole | null
  slug: string
  name: string
  description: string | null
  isSystem: boolean
  permissions: Permission[]
  maxPoAmountIdr: number | null
  maxDiscountPercent: number | null
  memberCount: number
}

export type ProvisionMemberPayload = {
  name: string
  email?: string
  temporaryPassword: string
  roleId: string
  employeeCode?: string | null
  jobTitle?: string | null
  extraPermissions?: MemberPermissionOverrides | null
}

export type UpdateMemberPayload = {
  roleId?: string
  employeeCode?: string | null
  jobTitle?: string | null
  extraPermissions?: MemberPermissionOverrides | null
  isActive?: boolean
}

export type RoleSavePayload = {
  name: string
  slug?: string
  description?: string | null
  permissions: Permission[]
  maxPoAmountIdr?: number | null
  maxDiscountPercent?: number | null
}
