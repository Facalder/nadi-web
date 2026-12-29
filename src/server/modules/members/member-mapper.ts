import 'server-only'
import { BadRequestError, ForbiddenError } from '@/server/api/errors'
import { slugifyKebab } from '@/server/api/module-helpers'
import type { UserRole, WorkspaceRole } from '@/shared/enums'
import { APP_CONSTANTS } from '@/shared/constants'
import {
  isSubsetPermissions,
  parseExtraPermissionsJson,
  parseRolePermissionsJson,
  resolveEffectivePermissions,
  type MemberPermissionOverrides,
  type Permission
} from '@/shared/permissions'
import type { UpdateMemberInput, WorkspaceMemberDto } from './members.types'

export type MemberRowProjection = {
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
  permissionsJson: string
  employeeCode: string | null
  jobTitle: string | null
  extraPermissionsJson: string | null
  isActive: boolean
  joinedAt: Date
  createdAt: Date
}

export function decodeMemberCursor(cursor: string): { createdAt: Date; id: string } {
  const parts = cursor.split('_')
  if (parts.length !== 2) {
    throw new BadRequestError('Cursor pagination tidak valid', 'INVALID_CURSOR')
  }
  const timestamp = Number(parts[0])
  const id = parts[1]
  if (!Number.isFinite(timestamp) || timestamp <= 0 || !id) {
    throw new BadRequestError('Cursor pagination tidak valid', 'INVALID_CURSOR')
  }
  return { createdAt: new Date(timestamp), id }
}

export function encodeMemberCursor(createdAt: Date, id: string): string {
  return `${createdAt.getTime()}_${id}`
}

export function resolveMemberLoginEmail(
  rawEmail: string | undefined,
  name: string,
  workspaceSlug: string
): string {
  const trimmed = rawEmail?.trim().toLowerCase() ?? ''
  if (trimmed.length > 0) {
    return trimmed
  }
  return `${slugifyKebab(name, 'kasir')}.${crypto.randomUUID().slice(0, 6)}@${workspaceSlug}${APP_CONSTANTS.SYNTHETIC_LOGIN_DOMAIN}`
}

export function mapMemberDto(row: MemberRowProjection): WorkspaceMemberDto {
  const rolePermissions = parseRolePermissionsJson(row.permissionsJson)
  const overrides = parseExtraPermissionsJson(row.extraPermissionsJson)
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    userId: row.userId,
    name: row.name,
    email: row.email,
    emailVerified: row.emailVerified,
    userRole: row.userRole,
    mustChangePassword: row.mustChangePassword,
    provisionedBy: row.provisionedBy,
    roleId: row.roleId,
    roleSlug: row.roleSlug,
    roleName: row.roleName,
    systemKey: row.systemKey,
    employeeCode: row.employeeCode,
    jobTitle: row.jobTitle,
    extraPermissions: overrides,
    effectivePermissions: resolveEffectivePermissions({
      systemKey: row.systemKey,
      rolePermissions,
      overrides
    }),
    isActive: row.isActive,
    joinedAt: row.joinedAt.toISOString(),
    createdAt: row.createdAt.toISOString()
  }
}

export function assertPrivilegeBoundaries(params: {
  actorSystemKey: string | null
  actorEffectivePermissions: readonly Permission[]
  targetSystemKey: string | null
  rolePermissions: readonly Permission[]
  overrides?: MemberPermissionOverrides | null
}): void {
  if (params.targetSystemKey === 'owner' && params.actorSystemKey !== 'owner') {
    throw new ForbiddenError(
      'Hanya owner yang dapat menetapkan role owner',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
  const combined = [...params.rolePermissions, ...(params.overrides?.grant ?? [])]
  if (!isSubsetPermissions(combined, params.actorEffectivePermissions)) {
    throw new ForbiddenError(
      'Kamu tidak dapat memberikan izin yang tidak kamu miliki',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
}

export function resolveMemberEffectivePermissions(row: {
  systemKey: WorkspaceRole | null
  permissionsJson: string
  extraPermissionsJson: string | null
}): Permission[] {
  return resolveEffectivePermissions({
    systemKey: row.systemKey,
    rolePermissions: parseRolePermissionsJson(row.permissionsJson),
    overrides: parseExtraPermissionsJson(row.extraPermissionsJson)
  })
}

export function assertCanManageExistingMember(params: {
  actorSystemKey: string | null
  actorEffectivePermissions: readonly Permission[]
  existingSystemKey: string | null
  existingEffectivePermissions: readonly Permission[]
}): void {
  if (params.existingSystemKey === 'owner' && params.actorSystemKey !== 'owner') {
    throw new ForbiddenError(
      'Kamu tidak memiliki izin mengelola anggota pemilik',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
  if (
    params.actorSystemKey !== 'owner' &&
    !isSubsetPermissions(params.existingEffectivePermissions, params.actorEffectivePermissions)
  ) {
    throw new ForbiddenError(
      'Kamu tidak dapat mengelola anggota dengan izin lebih tinggi darimu',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
}

export function assertMemberUpdateAllowed(params: {
  actorUserId: string
  actorSystemKey: string | null
  actorEffectivePermissions: readonly Permission[]
  existingSystemKey: string | null
  existingEffectivePermissions: readonly Permission[]
  existingRoleId: string
  existingUserId: string
  workspaceOwnerId: string
  input: UpdateMemberInput
}): void {
  assertCanManageExistingMember({
    actorSystemKey: params.actorSystemKey,
    actorEffectivePermissions: params.actorEffectivePermissions,
    existingSystemKey: params.existingSystemKey,
    existingEffectivePermissions: params.existingEffectivePermissions
  })
  if (params.existingUserId === params.actorUserId && params.input.isActive === false) {
    throw new BadRequestError('Kamu tidak dapat menonaktifkan keanggotaan diri sendiri')
  }
  if (
    params.actorSystemKey !== 'owner' &&
    params.existingUserId === params.actorUserId &&
    params.input.roleId &&
    params.input.roleId !== params.existingRoleId
  ) {
    throw new ForbiddenError('Kamu tidak dapat mengubah jabatanmu sendiri', 'SELF_ROLE_EDIT_DENIED')
  }
  if (
    params.workspaceOwnerId === params.existingUserId &&
    (params.input.isActive === false ||
      (params.input.roleId && params.input.roleId !== params.existingRoleId))
  ) {
    throw new ForbiddenError(
      'Pemilik utama toko tidak dapat dinonaktifkan atau diganti jabatannya',
      'WORKSPACE_OWNER_PROTECTED'
    )
  }
}

export function buildMemberUpdates(
  input: UpdateMemberInput,
  nextEmployeeCode: string | null | undefined
) {
  return {
    ...(input.roleId !== undefined ? { roleId: input.roleId } : {}),
    ...(nextEmployeeCode !== undefined ? { employeeCode: nextEmployeeCode } : {}),
    ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle?.trim() || null } : {}),
    ...(input.extraPermissions !== undefined
      ? {
          extraPermissionsJson: input.extraPermissions
            ? JSON.stringify(input.extraPermissions)
            : null
        }
      : {}),
    ...(input.isActive !== undefined ? { isActive: input.isActive } : {})
  }
}

export function assertMemberRemovable(params: {
  actorUserId: string
  actorSystemKey: string | null
  actorEffectivePermissions: readonly Permission[]
  existingUserId: string
  existingSystemKey: string | null
  existingEffectivePermissions: readonly Permission[]
  workspaceOwnerId: string
}): void {
  if (params.workspaceOwnerId === params.existingUserId) {
    throw new ForbiddenError('Pemilik utama toko tidak dapat dihapus', 'WORKSPACE_OWNER_PROTECTED')
  }
  if (params.existingUserId === params.actorUserId) {
    throw new BadRequestError('Kamu tidak dapat menghapus keanggotaan diri sendiri')
  }
  assertCanManageExistingMember({
    actorSystemKey: params.actorSystemKey,
    actorEffectivePermissions: params.actorEffectivePermissions,
    existingSystemKey: params.existingSystemKey,
    existingEffectivePermissions: params.existingEffectivePermissions
  })
}
