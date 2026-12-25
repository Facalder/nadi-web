import 'server-only'
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  bumpRbacCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb,
  slugifyKebab
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import { isSubsetPermissions, parseRolePermissionsJson } from '@/shared/permissions'
import {
  countActiveMembersByRole,
  createRoleBatch,
  findRoleById,
  findRoleBySlug,
  findWorkspacePolicyLimits,
  listRolesWithCounts,
  softDeleteRoleBatch,
  updateRoleBatch
} from './roles.repository'
import type { CreateRoleInput, UpdateRoleInput, WorkspaceRoleDto } from './roles.types'

async function assertRoleLimitsWithinDelegation(
  db: AppDatabase,
  workspace: WorkspaceAccessContext,
  input: { maxPoAmountIdr?: number | null; maxDiscountPercent?: number | null }
): Promise<void> {
  if (
    workspace.systemKey === 'owner' ||
    (input.maxPoAmountIdr === undefined && input.maxDiscountPercent === undefined)
  ) {
    return
  }
  const policy = await findWorkspacePolicyLimits(db, workspace.workspaceId)
  if (!policy) return
  const actorMaxPo = Math.min(
    workspace.maxPoAmountIdr ?? policy.managerMaxPoAmountIdr,
    policy.maxPoAmountIdr
  )
  const actorMaxDiscount = Math.min(
    workspace.maxDiscountPercent ?? policy.managerMaxDiscountPercent,
    policy.maxDiscountPercent
  )
  const reqPo =
    input.maxPoAmountIdr === undefined
      ? null
      : (input.maxPoAmountIdr ?? policy.managerMaxPoAmountIdr)
  if (reqPo !== null && reqPo > actorMaxPo) {
    throw new ForbiddenError(
      'Batas nominal PO melebihi batas delegasi Anda',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
  const reqDisc =
    input.maxDiscountPercent === undefined
      ? null
      : (input.maxDiscountPercent ?? policy.managerMaxDiscountPercent)
  if (reqDisc !== null && reqDisc > actorMaxDiscount) {
    throw new ForbiddenError(
      'Batas diskon melebihi batas delegasi Anda',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
}

async function resolveRoleSlug(
  db: AppDatabase,
  workspaceId: string,
  name: string,
  explicitSlug?: string
): Promise<string> {
  if (explicitSlug) {
    const existing = await findRoleBySlug(db, workspaceId, explicitSlug)
    if (existing) {
      throw new ConflictError('Slug role sudah digunakan di workspace ini', 'ROLE_SLUG_CONFLICT')
    }
    return explicitSlug
  }
  const base = slugifyKebab(name, 'custom-role')
  const existing = await findRoleBySlug(db, workspaceId, base)
  return existing ? `${base}-${crypto.randomUUID().slice(0, 6)}` : base
}

function mapRoleDto(
  row: NonNullable<Awaited<ReturnType<typeof findRoleById>>>,
  memberCount: number
): WorkspaceRoleDto {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    systemKey: row.systemKey,
    slug: row.slug,
    name: row.name,
    description: row.description,
    isSystem: row.isSystem,
    permissions: parseRolePermissionsJson(row.permissionsJson),
    maxPoAmountIdr: row.maxPoAmountIdr,
    maxDiscountPercent: row.maxDiscountPercent,
    memberCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}

export async function listWorkspaceRoles(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<WorkspaceRoleDto[]> {
  const workspace = requireActiveWorkspace(actor)
  const rows = await listRolesWithCounts(requireDb(bindings), workspace.workspaceId)
  return rows.map((row) => mapRoleDto(row, Number(row.memberCount)))
}

export async function createWorkspaceRole(
  actor: AuthActor,
  input: CreateRoleInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<WorkspaceRoleDto> {
  const workspace = requireActiveWorkspace(actor)
  if (!isSubsetPermissions(input.permissions, workspace.effectivePermissions)) {
    throw new ForbiddenError(
      'Anda tidak dapat memberikan permission yang tidak Anda miliki',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }

  const db = requireDb(bindings)
  await assertRoleLimitsWithinDelegation(db, workspace, input)
  const now = new Date()
  const roleId = crypto.randomUUID()
  const slug = await resolveRoleSlug(db, workspace.workspaceId, input.name, input.slug)

  await createRoleBatch(db, {
    id: roleId,
    workspaceId: workspace.workspaceId,
    slug,
    name: input.name.trim(),
    description: input.description?.trim() ?? null,
    permissionsJson: JSON.stringify(input.permissions),
    maxPoAmountIdr: input.maxPoAmountIdr ?? null,
    maxDiscountPercent: input.maxDiscountPercent ?? null,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })
  await bumpRbacCache(workspace.workspaceId, bindings)

  return {
    id: roleId,
    workspaceId: workspace.workspaceId,
    systemKey: null,
    slug,
    name: input.name.trim(),
    description: input.description?.trim() ?? null,
    isSystem: false,
    permissions: input.permissions,
    maxPoAmountIdr: input.maxPoAmountIdr ?? null,
    maxDiscountPercent: input.maxDiscountPercent ?? null,
    memberCount: 0,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString()
  }
}

export async function updateWorkspaceRole(
  actor: AuthActor,
  roleId: string,
  input: UpdateRoleInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<WorkspaceRoleDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findRoleById(db, workspace.workspaceId, roleId)
  if (!existing) {
    throw new NotFoundError('Role tidak ditemukan di workspace ini')
  }
  if (existing.systemKey === 'owner') {
    throw new ForbiddenError(
      'Role owner sistem bersifat permanen dan tidak dapat diubah',
      'SYSTEM_OWNER_IMMUTABLE'
    )
  }
  if (workspace.systemKey !== 'owner' && roleId === workspace.roleId) {
    throw new ForbiddenError(
      'Anda tidak dapat mengubah jabatan Anda sendiri',
      'SELF_ROLE_EDIT_DENIED'
    )
  }
  if (
    workspace.systemKey !== 'owner' &&
    !isSubsetPermissions(
      parseRolePermissionsJson(existing.permissionsJson),
      workspace.effectivePermissions
    )
  ) {
    throw new ForbiddenError(
      'Anda tidak dapat mengubah jabatan yang memiliki izin melebihi hak akses Anda',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
  const hasChange =
    input.name !== undefined ||
    input.description !== undefined ||
    input.permissions !== undefined ||
    input.maxPoAmountIdr !== undefined ||
    input.maxDiscountPercent !== undefined
  if (!hasChange) throw new BadRequestError('Tidak ada perubahan role yang dikirimkan')
  if (
    input.permissions &&
    !isSubsetPermissions(input.permissions, workspace.effectivePermissions)
  ) {
    throw new ForbiddenError(
      'Anda tidak dapat memberikan permission yang tidak Anda miliki',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
  await assertRoleLimitsWithinDelegation(db, workspace, input)

  const now = new Date()
  await updateRoleBatch(db, {
    roleId,
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    updates: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined
        ? { description: input.description ? input.description.trim() : null }
        : {}),
      ...(input.permissions !== undefined
        ? { permissionsJson: JSON.stringify(input.permissions) }
        : {}),
      ...(input.maxPoAmountIdr !== undefined ? { maxPoAmountIdr: input.maxPoAmountIdr } : {}),
      ...(input.maxDiscountPercent !== undefined
        ? { maxDiscountPercent: input.maxDiscountPercent }
        : {})
    },
    requestId,
    now
  })
  await bumpRbacCache(workspace.workspaceId, bindings)

  const updated = await findRoleById(db, workspace.workspaceId, roleId)
  if (!updated) throw new NotFoundError('Role tidak ditemukan setelah pembaruan')
  const memberCount = await countActiveMembersByRole(db, workspace.workspaceId, roleId)
  return mapRoleDto(updated, memberCount)
}

export async function deleteWorkspaceRole(
  actor: AuthActor,
  roleId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; roleId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const existing = await findRoleById(db, workspace.workspaceId, roleId)
  if (!existing) {
    throw new NotFoundError('Role tidak ditemukan di workspace ini')
  }
  if (existing.isSystem) {
    throw new ForbiddenError('Role sistem bawaan tidak dapat dihapus', 'SYSTEM_ROLE_IMMUTABLE')
  }

  const activeCount = await countActiveMembersByRole(db, workspace.workspaceId, roleId)
  if (activeCount > 0) {
    throw new ConflictError(
      'Role masih digunakan oleh karyawan aktif; pindahkan karyawan terlebih dahulu',
      'ROLE_IN_USE'
    )
  }

  const now = new Date()
  await softDeleteRoleBatch(db, {
    roleId,
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    displayName: existing.name,
    snapshotJson: JSON.stringify({
      id: existing.id,
      slug: existing.slug,
      name: existing.name,
      permissions: parseRolePermissionsJson(existing.permissionsJson)
    }),
    purgeAfter: computeTrashPurgeDate(now),
    requestId,
    now
  })
  await bumpRbacCache(workspace.workspaceId, bindings)
  return { deleted: true, roleId }
}
