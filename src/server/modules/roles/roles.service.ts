import 'server-only'
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  bumpRbacCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { isSubsetPermissions, parseRolePermissionsJson } from '@/shared/permissions'
import {
  assertRoleEditable,
  assertRoleLimitsWithinDelegation,
  resolveRoleSlug
} from './roles-guards'
import {
  countActiveMembersByRole,
  createRoleBatch,
  findRoleById,
  listRolesWithCounts,
  softDeleteRoleBatch,
  updateRoleBatch
} from './roles.repository'
import type { CreateRoleInput, UpdateRoleInput, WorkspaceRoleDto } from './roles.types'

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

function buildRoleUpdates(input: UpdateRoleInput, nextSlug: string | undefined) {
  return {
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
    ...(input.description !== undefined ? { description: input.description?.trim() || null } : {}),
    ...(input.permissions !== undefined
      ? { permissionsJson: JSON.stringify(input.permissions) }
      : {}),
    ...(input.maxPoAmountIdr !== undefined ? { maxPoAmountIdr: input.maxPoAmountIdr } : {}),
    ...(input.maxDiscountPercent !== undefined
      ? { maxDiscountPercent: input.maxDiscountPercent }
      : {})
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
      'Kamu tidak dapat memberikan izin yang tidak kamu miliki',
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
  if (!existing) throw new NotFoundError('Jabatan tidak ditemukan di toko ini')
  assertRoleEditable(workspace, existing, input)
  if (!Object.values(input).some((value) => value !== undefined)) {
    throw new BadRequestError('Tidak ada perubahan role yang dikirimkan')
  }
  await assertRoleLimitsWithinDelegation(db, workspace, input)
  const nextSlug =
    input.slug !== undefined && input.slug !== existing.slug
      ? await resolveRoleSlug(db, workspace.workspaceId, existing.name, input.slug)
      : undefined
  await updateRoleBatch(db, {
    roleId,
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    updates: buildRoleUpdates(input, nextSlug),
    requestId,
    now: new Date()
  })
  await bumpRbacCache(workspace.workspaceId, bindings)
  const updated = await findRoleById(db, workspace.workspaceId, roleId)
  if (!updated) throw new NotFoundError('Role tidak ditemukan setelah pembaruan')
  return mapRoleDto(updated, await countActiveMembersByRole(db, workspace.workspaceId, roleId))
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
  if (!existing) throw new NotFoundError('Jabatan tidak ditemukan di toko ini')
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
