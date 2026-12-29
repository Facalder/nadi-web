import 'server-only'
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  buildLikePattern,
  bumpRbacCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import { hashPassword } from '@/server/auth/password'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getServerEnv } from '@/server/env'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { assertRoleLimitsWithinDelegation } from '@/server/modules/roles/roles-guards'
import type { CursorPage } from '@/shared/api-contract'
import { resolveUniqueNamedCode } from '@/shared/code-generator'
import { parseExtraPermissionsJson, parseRolePermissionsJson } from '@/shared/permissions'
import {
  notifyMemberAccessUpdated,
  notifyMemberPasswordReset,
  notifyMemberRemoved
} from './member-notifications'
import {
  assertCanManageExistingMember,
  assertMemberRemovable,
  assertMemberUpdateAllowed,
  assertPrivilegeBoundaries,
  buildMemberUpdates,
  decodeMemberCursor,
  encodeMemberCursor,
  mapMemberDto,
  resolveMemberEffectivePermissions,
  resolveMemberLoginEmail
} from './member-mapper'
import {
  provisionMemberBatch,
  resetMemberPasswordBatch,
  softDeleteMemberBatch,
  updateMemberBatch
} from './member-mutations'
import {
  countOtherWorkspaceMemberships,
  findMemberByEmployeeCode,
  findMemberDetailById,
  findRoleInWorkspace,
  findUserByEmail,
  listMembersCursor
} from './members.repository'
import type {
  ListMembersQuery,
  ProvisionMemberInput,
  ResetMemberPasswordInput,
  UpdateMemberInput,
  WorkspaceMemberDto
} from './members.types'

export async function listWorkspaceMembers(
  actor: AuthActor,
  query: ListMembersQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<WorkspaceMemberDto>> {
  const workspace = requireActiveWorkspace(actor)
  const env = getServerEnv(bindings)
  const limit = Math.min(query.limit ?? env.DB_DEFAULT_PAGE_LIMIT, env.DB_MAX_PAGE_LIMIT)
  const cursor = query.cursor ? decodeMemberCursor(query.cursor) : null
  const rows = await listMembersCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    likePattern: buildLikePattern(query.q),
    activeOnly: query.activeOnly,
    cursorCreatedAt: cursor?.createdAt,
    cursorId: cursor?.id,
    limit
  })
  const hasMore = rows.length > limit
  const sliced = hasMore ? rows.slice(0, limit) : rows
  const last = sliced.at(-1)
  return {
    items: sliced.map(mapMemberDto),
    nextCursor: hasMore && last ? encodeMemberCursor(last.createdAt, last.id) : null,
    hasMore
  }
}

export async function provisionWorkspaceMember(
  actor: AuthActor,
  input: ProvisionMemberInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<WorkspaceMemberDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const role = await findRoleInWorkspace(db, workspace.workspaceId, input.roleId)
  if (!role) throw new NotFoundError('Jabatan tidak ditemukan di toko ini')
  assertPrivilegeBoundaries({
    actorSystemKey: workspace.systemKey,
    actorEffectivePermissions: workspace.effectivePermissions,
    targetSystemKey: role.systemKey,
    rolePermissions: parseRolePermissionsJson(role.permissionsJson),
    overrides: input.extraPermissions
  })
  await assertRoleLimitsWithinDelegation(db, workspace, role)
  const normalizedEmail = resolveMemberLoginEmail(input.email, input.name, workspace.workspaceSlug)
  if (await findUserByEmail(db, normalizedEmail)) {
    throw new ConflictError(
      'Email ini sudah dipakai oleh akun lain; gunakan email lain atau kosongkan untuk ID login otomatis',
      'EMAIL_ALREADY_EXISTS'
    )
  }
  const explicitCode = input.employeeCode?.trim().toUpperCase() || null
  const isTaken = async (c: string) =>
    Boolean(await findMemberByEmployeeCode(db, workspace.workspaceId, c))
  if (explicitCode && (await isTaken(explicitCode))) {
    throw new ConflictError('Kode karyawan sudah dipakai di toko ini', 'EMPLOYEE_CODE_EXISTS')
  }
  const employeeCode = explicitCode ?? (await resolveUniqueNamedCode('KRY', input.name, isTaken))
  const memberId = crypto.randomUUID()
  await provisionMemberBatch(db, {
    memberId,
    userId: crypto.randomUUID(),
    workspaceId: workspace.workspaceId,
    roleId: role.id,
    name: input.name.trim(),
    email: normalizedEmail,
    passwordHash: await hashPassword(input.temporaryPassword),
    employeeCode,
    jobTitle: input.jobTitle?.trim() || null,
    extraPermissionsJson: input.extraPermissions ? JSON.stringify(input.extraPermissions) : null,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await bumpRbacCache(workspace.workspaceId, bindings)
  const created = await findMemberDetailById(db, workspace.workspaceId, memberId)
  if (!created) throw new NotFoundError('Data karyawan tidak ditemukan setelah pendaftaran')
  return mapMemberDto(created)
}

export async function updateWorkspaceMember(
  actor: AuthActor,
  memberId: string,
  input: UpdateMemberInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<WorkspaceMemberDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findMemberDetailById(db, workspace.workspaceId, memberId)
  if (!existing) throw new NotFoundError('Karyawan tidak ditemukan di toko ini')

  assertMemberUpdateAllowed({
    actorUserId: actor.userId,
    actorSystemKey: workspace.systemKey,
    actorEffectivePermissions: workspace.effectivePermissions,
    existingSystemKey: existing.systemKey,
    existingEffectivePermissions: resolveMemberEffectivePermissions(existing),
    existingRoleId: existing.roleId,
    existingUserId: existing.userId,
    workspaceOwnerId: existing.workspaceOwnerId,
    input
  })

  const newRole =
    input.roleId && input.roleId !== existing.roleId
      ? await findRoleInWorkspace(db, workspace.workspaceId, input.roleId)
      : null
  if (input.roleId && input.roleId !== existing.roleId && !newRole) {
    throw new NotFoundError('Jabatan tujuan tidak ditemukan di toko ini')
  }
  const nextOverrides =
    input.extraPermissions !== undefined
      ? input.extraPermissions
      : parseExtraPermissionsJson(existing.extraPermissionsJson)
  if (existing.workspaceOwnerId !== existing.userId) {
    const rolePermJson = newRole ? newRole.permissionsJson : existing.permissionsJson
    assertPrivilegeBoundaries({
      actorSystemKey: workspace.systemKey,
      actorEffectivePermissions: workspace.effectivePermissions,
      targetSystemKey: newRole ? newRole.systemKey : existing.systemKey,
      rolePermissions: parseRolePermissionsJson(rolePermJson),
      overrides: nextOverrides
    })
    await assertRoleLimitsWithinDelegation(db, workspace, {
      maxPoAmountIdr: newRole ? newRole.maxPoAmountIdr : existing.roleMaxPoAmountIdr,
      maxDiscountPercent: newRole ? newRole.maxDiscountPercent : existing.roleMaxDiscountPercent
    })
  }
  const nextEmployeeCode =
    input.employeeCode !== undefined ? input.employeeCode?.trim().toUpperCase() || null : undefined
  if (nextEmployeeCode && nextEmployeeCode !== existing.employeeCode) {
    const conflict = await findMemberByEmployeeCode(db, workspace.workspaceId, nextEmployeeCode)
    if (conflict && conflict.id !== memberId) {
      throw new ConflictError('Kode karyawan sudah dipakai di toko ini', 'EMPLOYEE_CODE_EXISTS')
    }
  }
  await updateMemberBatch(db, {
    memberId,
    userId: existing.userId,
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    clearWorkspaceSessions: input.isActive === false,
    updates: buildMemberUpdates(input, nextEmployeeCode),
    requestId,
    now: new Date()
  })
  await notifyMemberAccessUpdated(workspace, memberId, existing.userId, bindings, requestId)
  const updated = await findMemberDetailById(db, workspace.workspaceId, memberId)
  if (!updated) throw new NotFoundError('Karyawan tidak ditemukan setelah pembaruan')
  return mapMemberDto(updated)
}

export async function resetWorkspaceMemberPassword(
  actor: AuthActor,
  memberId: string,
  input: ResetMemberPasswordInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ reset: true; memberId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findMemberDetailById(db, workspace.workspaceId, memberId)
  if (!existing) throw new NotFoundError('Karyawan tidak ditemukan di toko ini')
  if (existing.userId === actor.userId) {
    throw new BadRequestError('Gunakan pengaturan keamanan untuk mengganti kata sandimu sendiri')
  }
  if (existing.workspaceOwnerId === existing.userId || existing.userRole === 'super_admin') {
    throw new ForbiddenError('Password akun pemilik tidak dapat di-reset')
  }
  assertCanManageExistingMember({
    actorSystemKey: workspace.systemKey,
    actorEffectivePermissions: workspace.effectivePermissions,
    existingSystemKey: existing.systemKey,
    existingEffectivePermissions: resolveMemberEffectivePermissions(existing)
  })
  const otherWs = await countOtherWorkspaceMemberships(db, existing.userId, workspace.workspaceId)
  if (existing.provisionedBy === null || otherWs > 0) {
    throw new ForbiddenError('Reset password hanya berlaku untuk karyawan Mode B di toko ini')
  }
  await resetMemberPasswordBatch(db, {
    memberId,
    userId: existing.userId,
    workspaceId: workspace.workspaceId,
    passwordHash: await hashPassword(input.temporaryPassword),
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now: new Date()
  })
  await notifyMemberPasswordReset(
    workspace.workspaceId,
    memberId,
    existing.userId,
    bindings,
    requestId
  )
  return { reset: true, memberId }
}

export async function removeWorkspaceMember(
  actor: AuthActor,
  memberId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; memberId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findMemberDetailById(db, workspace.workspaceId, memberId)
  if (!existing) throw new NotFoundError('Karyawan tidak ditemukan di toko ini')
  const { id, userId, email, roleId, employeeCode, name, systemKey, workspaceOwnerId } = existing
  assertMemberRemovable({
    actorUserId: actor.userId,
    actorSystemKey: workspace.systemKey,
    actorEffectivePermissions: workspace.effectivePermissions,
    existingUserId: userId,
    existingSystemKey: systemKey,
    existingEffectivePermissions: resolveMemberEffectivePermissions(existing),
    workspaceOwnerId
  })
  const now = new Date()
  await softDeleteMemberBatch(db, {
    memberId,
    userId,
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    displayName: name,
    snapshotJson: JSON.stringify({ id, userId, email, roleId, employeeCode }),
    purgeAfter: computeTrashPurgeDate(now),
    requestId,
    now
  })
  await notifyMemberRemoved(workspace.workspaceId, memberId, name, bindings, requestId)
  return { deleted: true, memberId }
}
