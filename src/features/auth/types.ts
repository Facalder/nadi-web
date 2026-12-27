import type { UserRole, WorkspaceRole, WorkspaceStatus } from '@/shared/enums'
import type { Permission } from '@/shared/permissions'

export type AuthUserDto = {
  id: string
  name: string
  email: string
  emailVerified: boolean
  role: UserRole
  mustChangePassword: boolean
  provisionedBy: string | null
}

export type AuthSessionDto = {
  id: string
  activeWorkspaceId: string | null
  expiresAt: string
}

export type WorkspaceAccessContextDto = {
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

export type WorkspaceSummaryDto = {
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

export type AuthMeDto = {
  user: AuthUserDto
  session: AuthSessionDto
  activeWorkspace: WorkspaceAccessContextDto | null
  workspaces: WorkspaceSummaryDto[]
}

export type SignInEmailInput = {
  email: string
  password: string
}

export type SignUpEmailInput = {
  name: string
  email: string
  password: string
  callbackURL?: string
}

export type SendVerificationOtpInput = {
  email: string
  type: 'email-verification' | 'sign-in' | 'forget-password'
}

export type VerifyEmailOtpInput = {
  email: string
  otp: string
}

export type RequestPasswordResetInput = {
  email: string
  redirectTo: string
}

export type ResetPasswordInput = {
  token: string
  newPassword: string
}

export type ChangeFirstPasswordInput = {
  currentPassword: string
  newPassword: string
}

export type VerifyEmailOtpResult = {
  status: boolean
  token: string | null
}
