import 'server-only'
import type { UserRole, WorkspaceRole, WorkspaceStatus } from '@/shared/enums'
import type { Permission } from '@/shared/permissions'

export type WorkspaceAccessContext = {
  workspaceId: string
  workspaceName: string
  workspaceSlug: string
  workspaceLogoUrl: string | null
  workspaceStatus: WorkspaceStatus
  memberId: string
  roleId: string
  roleSlug: string
  roleName: string
  systemKey: WorkspaceRole | null
  effectivePermissions: Permission[]
  maxPoAmountIdr: number | null
  maxDiscountPercent: number | null
}

export type WorkspaceSummaryItem = {
  workspaceId: string
  name: string
  slug: string
  logoUrl: string | null
  businessType: string
  businessTypeLabel: string | null
  status: WorkspaceStatus
  roleId: string
  roleSlug: string
  roleName: string
  systemKey: WorkspaceRole | null
  isActive: boolean
}

export type AuthActor = {
  userId: string
  name: string
  email: string
  emailVerified: boolean
  role: UserRole
  mustChangePassword: boolean
  provisionedBy: string | null
  sessionId: string
  sessionToken: string
  sessionExpiresAt: string
  activeWorkspaceId: string | null
  workspace: WorkspaceAccessContext | null
}

export type AuthMeResult = {
  user: {
    id: string
    name: string
    email: string
    emailVerified: boolean
    role: UserRole
    mustChangePassword: boolean
    provisionedBy: string | null
  }
  session: {
    id: string
    activeWorkspaceId: string | null
    expiresAt: string
  }
  activeWorkspace: WorkspaceAccessContext | null
  workspaces: WorkspaceSummaryItem[]
}

export type AccountDevice = {
  id: string
  userAgent: string | null
  ipAddress: string | null
  createdAt: string
  expiresAt: string
  lastActiveAt: string | null
  isCurrent: boolean
  isActiveNow: boolean
}

export type SwitchWorkspaceInput = {
  workspaceId: string
}

export type FirstPasswordInput = {
  currentPassword: string
  newPassword: string
}
