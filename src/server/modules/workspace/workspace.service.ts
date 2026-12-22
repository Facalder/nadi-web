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
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { SYSTEM_ROLE_DEFINITIONS } from '@/shared/permissions'
import {
  createWorkspaceBatch,
  findWorkspaceById,
  findWorkspaceBySlug,
  findWorkspacesByUserId,
  softDeleteWorkspaceBatch,
  updateWorkspaceBatch
} from './workspace.repository'
import type {
  CreateWorkspaceInput,
  CreateWorkspaceResult,
  UpdateWorkspaceInput,
  WorkspaceDetailDto
} from './workspace.types'

async function resolveUniqueSlug(
  db: AppDatabase,
  name: string,
  explicitSlug?: string
): Promise<string> {
  if (explicitSlug) {
    const existing = await findWorkspaceBySlug(db, explicitSlug)
    if (existing) {
      throw new ConflictError('Slug toko sudah digunakan', 'WORKSPACE_SLUG_CONFLICT')
    }
    return explicitSlug
  }
  const base = slugifyKebab(name, 'toko-nadi')
  const existing = await findWorkspaceBySlug(db, base)
  return existing ? `${base}-${crypto.randomUUID().slice(0, 6)}` : base
}

export async function listUserWorkspaces(actor: AuthActor, bindings: RuntimeBindings) {
  return findWorkspacesByUserId(requireDb(bindings), actor.userId)
}

export async function getCurrentWorkspace(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<WorkspaceDetailDto> {
  const workspace = requireActiveWorkspace(actor)
  const row = await findWorkspaceById(requireDb(bindings), workspace.workspaceId)
  if (!row) {
    throw new NotFoundError('Workspace tidak ditemukan')
  }
  return {
    id: row.id,
    ownerId: row.ownerId,
    name: row.name,
    slug: row.slug,
    businessType: row.businessType,
    status: row.status,
    timezone: row.timezone,
    currency: row.currency,
    createdAt: row.createdAt.toISOString()
  }
}

export async function createWorkspace(
  actor: AuthActor,
  input: CreateWorkspaceInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<CreateWorkspaceResult> {
  const db = requireDb(bindings)
  const now = new Date()
  const workspaceId = crypto.randomUUID()
  const slug = await resolveUniqueSlug(db, input.name, input.slug)
  const seededRoles = SYSTEM_ROLE_DEFINITIONS.map((def) => ({
    id: crypto.randomUUID(),
    systemKey: def.systemKey,
    slug: def.slug,
    name: def.name,
    description: def.description,
    permissionsJson: JSON.stringify(def.permissions)
  }))
  const ownerRole = seededRoles.find((role) => role.systemKey === 'owner')!
  const timezone = input.timezone?.trim() || 'Asia/Jakarta'
  const currency = input.currency?.trim().toUpperCase() || 'IDR'

  await createWorkspaceBatch(db, {
    workspaceId,
    ownerId: actor.userId,
    sessionId: actor.sessionId,
    name: input.name.trim(),
    slug,
    businessType: input.businessType,
    timezone,
    currency,
    ownerRoleId: ownerRole.id,
    roles: seededRoles,
    requestId,
    now
  })
  await bumpRbacCache(workspaceId, bindings)

  return {
    workspace: {
      id: workspaceId,
      ownerId: actor.userId,
      name: input.name.trim(),
      slug,
      businessType: input.businessType,
      status: 'active',
      timezone,
      currency,
      createdAt: now.toISOString()
    },
    roles: seededRoles.map((role) => ({
      id: role.id,
      systemKey: role.systemKey,
      slug: role.slug,
      name: role.name,
      isSystem: true
    }))
  }
}

export async function updateCurrentWorkspace(
  actor: AuthActor,
  input: UpdateWorkspaceInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<WorkspaceDetailDto> {
  const workspace = requireActiveWorkspace(actor)
  if (
    input.name === undefined &&
    input.businessType === undefined &&
    input.timezone === undefined
  ) {
    throw new BadRequestError('Tidak ada perubahan yang dikirimkan')
  }
  await updateWorkspaceBatch(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    name: input.name?.trim(),
    businessType: input.businessType,
    timezone: input.timezone?.trim(),
    requestId,
    now: new Date()
  })
  await bumpRbacCache(workspace.workspaceId, bindings)
  return getCurrentWorkspace(actor, bindings)
}

export async function deleteCurrentWorkspace(
  actor: AuthActor,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; workspaceId: string }> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const row = await findWorkspaceById(db, workspace.workspaceId)
  if (!row) {
    throw new NotFoundError('Workspace tidak ditemukan')
  }
  if (row.ownerId !== actor.userId) {
    throw new ForbiddenError('Hanya pemilik utama workspace yang dapat menghapus toko')
  }

  const now = new Date()
  await softDeleteWorkspaceBatch(db, {
    workspaceId: workspace.workspaceId,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    displayName: row.name,
    snapshotJson: JSON.stringify({
      id: row.id,
      ownerId: row.ownerId,
      name: row.name,
      slug: row.slug,
      businessType: row.businessType
    }),
    purgeAfter: computeTrashPurgeDate(now),
    requestId,
    now
  })
  await bumpRbacCache(workspace.workspaceId, bindings)
  return { deleted: true, workspaceId: workspace.workspaceId }
}
