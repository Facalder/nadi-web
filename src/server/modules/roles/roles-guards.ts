import 'server-only'
import { ConflictError, ForbiddenError } from '@/server/api/errors'
import { slugifyKebab } from '@/server/api/module-helpers'
import type { AppDatabase } from '@/server/db/client'
import type { WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import { isSubsetPermissions, parseRolePermissionsJson } from '@/shared/permissions'
import { isReservedRoleSlug } from '@/shared/routes'
import { findRoleById, findRoleBySlug, findWorkspacePolicyLimits } from './roles.repository'
import type { UpdateRoleInput } from './roles.types'

export async function assertRoleLimitsWithinDelegation(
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
      'Batas belanja stok melebihi batas delegasimu',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
  const reqDisc =
    input.maxDiscountPercent === undefined
      ? null
      : (input.maxDiscountPercent ?? policy.managerMaxDiscountPercent)
  if (reqDisc !== null && reqDisc > actorMaxDiscount) {
    throw new ForbiddenError(
      'Batas diskon melebihi batas delegasimu',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
}

export async function resolveRoleSlug(
  db: AppDatabase,
  workspaceId: string,
  name: string,
  explicitSlug?: string
): Promise<string> {
  if (explicitSlug) {
    if (isReservedRoleSlug(explicitSlug)) {
      throw new ConflictError('Slug role dicadangkan oleh sistem', 'ROLE_SLUG_RESERVED')
    }
    const existing = await findRoleBySlug(db, workspaceId, explicitSlug)
    if (existing) {
      throw new ConflictError('Alamat jabatan sudah digunakan di toko ini', 'ROLE_SLUG_CONFLICT')
    }
    return explicitSlug
  }
  const candidate = slugifyKebab(name, 'custom-role')
  const base = isReservedRoleSlug(candidate) ? `peran-${candidate}` : candidate
  const existing = await findRoleBySlug(db, workspaceId, base)
  return existing ? `${base}-${crypto.randomUUID().slice(0, 6)}` : base
}

export function assertRoleEditable(
  workspace: WorkspaceAccessContext,
  existing: NonNullable<Awaited<ReturnType<typeof findRoleById>>>,
  input: UpdateRoleInput
) {
  if (existing.systemKey === 'owner') {
    throw new ForbiddenError(
      'Role owner sistem bersifat permanen dan tidak dapat diubah',
      'SYSTEM_OWNER_IMMUTABLE'
    )
  }
  if (input.slug !== undefined && existing.isSystem && input.slug !== existing.slug) {
    throw new ForbiddenError('Slug role sistem tidak dapat diubah', 'SYSTEM_ROLE_IMMUTABLE')
  }
  if (workspace.systemKey !== 'owner' && existing.id === workspace.roleId) {
    throw new ForbiddenError('Kamu tidak dapat mengubah jabatanmu sendiri', 'SELF_ROLE_EDIT_DENIED')
  }
  if (
    workspace.systemKey !== 'owner' &&
    !isSubsetPermissions(
      parseRolePermissionsJson(existing.permissionsJson),
      workspace.effectivePermissions
    )
  ) {
    throw new ForbiddenError(
      'Kamu tidak dapat mengubah jabatan yang memiliki izin melebihi hak aksesmu',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
  if (
    input.permissions &&
    !isSubsetPermissions(input.permissions, workspace.effectivePermissions)
  ) {
    throw new ForbiddenError(
      'Kamu tidak dapat memberikan izin yang tidak kamu miliki',
      'PRIVILEGE_ESCALATION_DENIED'
    )
  }
}
