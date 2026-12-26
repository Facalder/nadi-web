import 'server-only'
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  RateLimitError
} from '@/server/api/errors'
import {
  bumpRbacCache,
  computeTrashPurgeDate,
  requireActiveWorkspace,
  requireDb
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import { sendEmailWithResend } from '@/server/mail/resend'
import {
  buildWorkspaceDeletedEmail,
  buildWorkspaceDeletionCodeEmail
} from '@/server/mail/templates'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import { APP_CONSTANTS } from '@/shared/constants'
import { ROUTES } from '@/shared/routes'
import { getPublicEnv } from '@/shared/env'
import {
  claimDeletionAttempt,
  hasOpenShiftInWorkspace,
  listDeletedOwnedWorkspaces,
  removeDeletionCode,
  restoreWorkspaceBatch,
  saveDeletionCode,
  softDeleteWorkspaceBatch
} from './workspace-deletion.repository'
import {
  countOwnedWorkspaces,
  findWorkspaceById,
  findWorkspaceBySlug
} from './workspace.repository'
import type {
  DeletedWorkspaceDto,
  DeleteWorkspaceInput,
  DeletionCodeResult
} from './workspace.types'

const CODE_TTL_SECONDS = 600
const CODE_RESEND_SECONDS = 60
const CODE_MAX_ATTEMPTS = 5
const RESTORE_WINDOW_MS = APP_CONSTANTS.TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000

function codeKey(workspaceId: string): string {
  return `workspace-delete:${workspaceId}`
}

function hashCode(
  bindings: RuntimeBindings,
  workspaceId: string,
  ownerId: string,
  code: string
): string {
  return createHmac('sha256', getServerEnv(bindings).BETTER_AUTH_SECRET)
    .update(`${workspaceId}:${ownerId}:${code}`)
    .digest('hex')
}

async function requireOwnedActiveWorkspace(actor: AuthActor, db: AppDatabase) {
  const workspace = requireActiveWorkspace(actor)
  const row = await findWorkspaceById(db, workspace.workspaceId)
  if (!row) {
    throw new NotFoundError('Toko tidak ditemukan')
  }
  if (row.ownerId !== actor.userId) {
    throw new ForbiddenError('Hanya pemilik utama yang bisa menghapus toko')
  }
  return { workspace, row }
}

export async function requestWorkspaceDeletionCode(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<DeletionCodeResult> {
  const db = requireDb(bindings)
  const { row } = await requireOwnedActiveWorkspace(actor, db)
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const now = new Date()
  const key = codeKey(row.id)
  const saved = await saveDeletionCode(db, {
    key,
    codeHash: hashCode(bindings, row.id, actor.userId, code),
    expiresAt: new Date(now.getTime() + CODE_TTL_SECONDS * 1000),
    resendBefore: new Date(now.getTime() - CODE_RESEND_SECONDS * 1000),
    now
  })
  if (!saved) {
    throw new RateLimitError('Tunggu 1 menit sebelum meminta kode baru.')
  }

  try {
    await sendEmailWithResend(
      await buildWorkspaceDeletionCodeEmail({
        to: actor.email,
        name: actor.name,
        workspaceName: row.name,
        code,
        appUrl: getPublicEnv().NEXT_PUBLIC_APP_URL
      }),
      bindings
    )
  } catch (error) {
    await removeDeletionCode(db, key)
    throw error
  }
  return { sentTo: actor.email, resendInSeconds: CODE_RESEND_SECONDS }
}

async function consumeDeletionCode(
  db: AppDatabase,
  bindings: RuntimeBindings,
  params: { workspaceId: string; ownerId: string; code: string }
): Promise<void> {
  const key = codeKey(params.workspaceId)
  const expired = () =>
    new BadRequestError('Kode sudah tidak berlaku. Minta kode baru.', 'DELETION_CODE_EXPIRED')
  const stored = await claimDeletionAttempt(db, {
    key,
    maxAttempts: CODE_MAX_ATTEMPTS,
    now: new Date()
  })
  if (!stored) {
    throw expired()
  }
  const expected = Buffer.from((JSON.parse(stored) as { hash: string }).hash, 'hex')
  const actual = Buffer.from(
    hashCode(bindings, params.workspaceId, params.ownerId, params.code),
    'hex'
  )
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw new BadRequestError('Kode salah. Cek email terbaru.', 'INVALID_DELETION_CODE')
  }
  if (!(await removeDeletionCode(db, key))) {
    throw expired()
  }
}

async function sendDeletedNotice(
  actor: AuthActor,
  bindings: RuntimeBindings,
  workspaceName: string,
  restoreUntil: Date
): Promise<void> {
  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL
  try {
    await sendEmailWithResend(
      await buildWorkspaceDeletedEmail({
        to: actor.email,
        name: actor.name,
        workspaceName,
        restoreUntil: restoreUntil.toISOString(),
        dashboardUrl: `${appUrl}${ROUTES.DASHBOARD}`,
        appUrl
      }),
      bindings
    )
  } catch (error) {
    getLogger().warn({ err: error }, 'Gagal mengirim email toko dihapus')
  }
}

export async function deleteCurrentWorkspace(
  actor: AuthActor,
  input: DeleteWorkspaceInput,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ deleted: true; workspaceId: string }> {
  const db = requireDb(bindings)
  const { workspace, row } = await requireOwnedActiveWorkspace(actor, db)
  if (input.workspaceName.trim() !== row.name.trim()) {
    throw new BadRequestError('Nama toko tidak sama.', 'WORKSPACE_NAME_MISMATCH')
  }
  if (await hasOpenShiftInWorkspace(db, row.id)) {
    throw new ConflictError(
      'Masih ada shift kasir yang terbuka. Tutup dulu, lalu hapus toko.',
      'SHIFT_OPEN'
    )
  }
  await consumeDeletionCode(db, bindings, {
    workspaceId: row.id,
    ownerId: actor.userId,
    code: input.code
  })

  const now = new Date()
  const purgeAfter = computeTrashPurgeDate(now)
  await softDeleteWorkspaceBatch(db, {
    workspaceId: row.id,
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
    purgeAfter,
    requestId,
    now
  })
  await bumpRbacCache(row.id, bindings)
  await sendDeletedNotice(actor, bindings, row.name, purgeAfter)
  return { deleted: true, workspaceId: row.id }
}

export async function listDeletedWorkspaces(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<DeletedWorkspaceDto[]> {
  const rows = await listDeletedOwnedWorkspaces(requireDb(bindings), {
    ownerId: actor.userId,
    deletedAfter: new Date(Date.now() - RESTORE_WINDOW_MS)
  })
  return rows.map((row) => {
    const deletedAt = row.deletedAt as Date
    return {
      id: row.id,
      name: row.name,
      businessType: row.businessType,
      businessTypeLabel: row.businessTypeLabel,
      deletedAt: deletedAt.toISOString(),
      restoreUntil: computeTrashPurgeDate(deletedAt).toISOString()
    }
  })
}

export async function restoreDeletedWorkspace(
  actor: AuthActor,
  workspaceId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ restored: true; workspaceId: string }> {
  const db = requireDb(bindings)
  const now = new Date()
  const [row] = await listDeletedOwnedWorkspaces(db, {
    ownerId: actor.userId,
    deletedAfter: new Date(now.getTime() - RESTORE_WINDOW_MS),
    workspaceId
  })
  if (!row) {
    throw new NotFoundError('Toko tidak ditemukan atau sudah lewat 30 hari')
  }
  const maxWorkspaces = getServerEnv(bindings).MAX_WORKSPACES_PER_USER
  if ((await countOwnedWorkspaces(db, actor.userId)) >= maxWorkspaces) {
    throw new ForbiddenError(
      `Jumlah toko aktif sudah mencapai batas maksimal (${maxWorkspaces} toko)`,
      'WORKSPACE_LIMIT_REACHED'
    )
  }
  const slug = (await findWorkspaceBySlug(db, row.slug))
    ? `${row.slug}-${crypto.randomUUID().slice(0, 6)}`
    : row.slug
  await restoreWorkspaceBatch(db, {
    workspaceId: row.id,
    actorId: actor.userId,
    slug,
    requestId,
    now
  })
  await bumpRbacCache(row.id, bindings)
  return { restored: true, workspaceId: row.id }
}
