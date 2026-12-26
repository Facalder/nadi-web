import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { BadRequestError, ConflictError, NotFoundError } from '@/server/api/errors'
import {
  buildCursorPage,
  bumpModuleCache,
  decodeTimestampCursor,
  requireActiveWorkspace,
  requireDb,
  resolvePageLimit
} from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
import { getTrashEntityHandler } from './trash-registry'
import {
  buildExpiredTrashPurgeStatements,
  executeTrashPurgeBatch,
  executeTrashRestoreBatch,
  findExpiredTrashItems,
  findTrashItemById,
  listTrashCursor,
  runPurgeStatementsBatch
} from './trash.repository'
import type {
  ListTrashQuery,
  PurgeExpiredTrashResultDto,
  PurgeTrashResultDto,
  RestoreTrashResultDto,
  TrashItemDto
} from './trash.types'

async function deleteR2ObjectSafely(
  r2Bucket: R2Bucket | undefined,
  r2Key: string | null
): Promise<boolean> {
  if (!r2Bucket || !r2Key) {
    return false
  }
  try {
    await r2Bucket.delete(r2Key)
    return true
  } catch (error) {
    getLogger().warn({ err: error, r2Key }, 'Gagal menghapus objek R2 saat purge trash')
    return false
  }
}

export async function listWorkspaceTrash(
  actor: AuthActor,
  query: ListTrashQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<TrashItemDto>> {
  const workspace = requireActiveWorkspace(actor)
  const limit = resolvePageLimit(query.limit, bindings)
  const cursor = query.cursor ? decodeTimestampCursor(query.cursor) : null
  const rows = await listTrashCursor(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    entityType: query.entityType,
    cursorDeletedAt: cursor?.timestamp,
    cursorId: cursor?.id,
    limit
  })

  const page = buildCursorPage(rows, limit, (row) => ({
    timestamp: row.deletedAt,
    id: row.id
  }))

  return {
    ...page,
    items: page.items.map((row) => ({
      id: row.id,
      workspaceId: row.workspaceId,
      entityType: row.entityType,
      entityId: row.entityId,
      displayName: row.displayName,
      deletedBy: row.deletedBy,
      deletedAt: row.deletedAt.toISOString(),
      purgeAfter: row.purgeAfter.toISOString()
    }))
  }
}

export async function restoreWorkspaceTrashItem(
  actor: AuthActor,
  trashId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<RestoreTrashResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const item = await findTrashItemById(db, workspace.workspaceId, trashId)
  if (!item) {
    throw new NotFoundError('Item sampah tidak ditemukan atau sudah dipulihkan')
  }

  const handler = getTrashEntityHandler(item.entityType)
  if (!handler) {
    throw new BadRequestError('Jenis data sampah ini tidak didukung untuk pemulihan')
  }

  const now = new Date()
  await handler.validateRestore(db, workspace.workspaceId, item.entityId, workspace)
  const restoreStmt = handler.buildRestore(db, workspace.workspaceId, item.entityId, now)

  await executeTrashRestoreBatch(db, {
    trashId: item.id,
    workspaceId: workspace.workspaceId,
    entityType: item.entityType,
    entityId: item.entityId,
    restoreStmt,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })

  if (handler.cacheNamespace) {
    await bumpModuleCache(handler.cacheNamespace(workspace.workspaceId), bindings)
  }
  return {
    restored: true,
    trashId: item.id,
    entityType: item.entityType,
    entityId: item.entityId
  }
}

export async function purgeWorkspaceTrashItem(
  actor: AuthActor,
  trashId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<PurgeTrashResultDto> {
  const workspace = requireActiveWorkspace(actor)
  const db = requireDb(bindings)
  const item = await findTrashItemById(db, workspace.workspaceId, trashId)
  if (!item) {
    throw new NotFoundError('Item sampah tidak ditemukan')
  }

  const handler = getTrashEntityHandler(item.entityType)
  if (!handler) {
    throw new BadRequestError('Jenis data sampah ini tidak didukung untuk penghapusan permanen')
  }

  const canPurge = await handler.canPurge(db, workspace.workspaceId, item.entityId)
  if (!canPurge) {
    throw new ConflictError(
      'Data masih memiliki riwayat transaksi atau referensi terkait sehingga tidak dapat dihapus permanen',
      'PURGE_REFERENCED'
    )
  }

  const r2Key = handler.extractR2Key
    ? await handler.extractR2Key(db, workspace.workspaceId, item.entityId, item.snapshotJson)
    : null
  const deleteStmt = handler.buildHardDelete(db, workspace.workspaceId, item.entityId)
  const now = new Date()

  await executeTrashPurgeBatch(db, {
    trashId: item.id,
    workspaceId: workspace.workspaceId,
    entityType: item.entityType,
    entityId: item.entityId,
    deleteStmt,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId,
    now
  })

  const r2ObjectDeleted = await deleteR2ObjectSafely(bindings.R2_BUCKET, r2Key)
  if (handler.cacheNamespace) {
    await bumpModuleCache(handler.cacheNamespace(workspace.workspaceId), bindings)
  }
  return {
    purged: true,
    trashId: item.id,
    entityType: item.entityType,
    entityId: item.entityId,
    r2ObjectDeleted
  }
}

export async function purgeExpiredTrashInScope(
  db: AppDatabase,
  options: {
    workspaceId?: string
    r2Bucket?: R2Bucket
    actorId?: string | null
    actorRole?: string
    requestId?: string
    now?: Date
    limit?: number
  }
): Promise<PurgeExpiredTrashResultDto> {
  const now = options.now ?? new Date()
  const rows = await findExpiredTrashItems(db, {
    workspaceId: options.workspaceId,
    now,
    limit: options.limit ?? 50
  })

  const statements: BatchItem<'sqlite'>[] = []
  const r2Keys: string[] = []
  let purgedCount = 0
  let skippedCount = 0

  for (const item of rows) {
    if (!item.workspaceId) {
      skippedCount += 1
      continue
    }
    const handler = getTrashEntityHandler(item.entityType)
    if (!handler || !(await handler.canPurge(db, item.workspaceId, item.entityId))) {
      skippedCount += 1
      continue
    }
    const r2Key = handler.extractR2Key
      ? await handler.extractR2Key(db, item.workspaceId, item.entityId, item.snapshotJson)
      : null
    if (r2Key) {
      r2Keys.push(r2Key)
    }
    statements.push(
      ...buildExpiredTrashPurgeStatements(db, {
        trashId: item.id,
        workspaceId: item.workspaceId,
        entityType: item.entityType,
        entityId: item.entityId,
        deleteEntityStmt: handler.buildHardDelete(db, item.workspaceId, item.entityId),
        actorId: options.actorId ?? null,
        actorRole: options.actorRole ?? 'system_cron',
        requestId: options.requestId,
        now
      })
    )
    purgedCount += 1
  }

  await runPurgeStatementsBatch(db, statements)
  await Promise.all(r2Keys.map((key) => deleteR2ObjectSafely(options.r2Bucket, key)))
  return { purgedCount, skippedCount }
}

export async function purgeWorkspaceExpiredTrash(
  actor: AuthActor,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<PurgeExpiredTrashResultDto> {
  const workspace = requireActiveWorkspace(actor)
  return purgeExpiredTrashInScope(requireDb(bindings), {
    workspaceId: workspace.workspaceId,
    r2Bucket: bindings.R2_BUCKET,
    actorId: actor.userId,
    actorRole: workspace.roleSlug,
    requestId
  })
}
