import 'server-only'
import type { UserRole, WorkspaceRole } from '@/shared/enums'
import type { MemberPermissionOverrides, Permission } from '@/shared/permissions'

export type WorkspaceMemberDto = {
  id: string
  workspaceId: string
  userId: string
  name: string
  email: string
  emailVerified: boolean
  userRole: UserRole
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
  createdAt: string
}

export type ListMembersQuery = {
  cursor?: string
  limit?: number
  q?: string
  activeOnly?: boolean
}

export type ProvisionMemberInput = {
  name: string
  email?: string
  temporaryPassword: string
  roleId: string
  employeeCode?: string | null
  jobTitle?: string | null
  extraPermissions?: MemberPermissionOverrides | null
}

export type UpdateMemberInput = {
  roleId?: string
  employeeCode?: string | null
  jobTitle?: string | null
  extraPermissions?: MemberPermissionOverrides | null
  isActive?: boolean
}

export type ResetMemberPasswordInput = {
  temporaryPassword: string
}
