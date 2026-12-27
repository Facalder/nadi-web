import 'server-only'
import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, mediaAssets, trash } from '@/server/db/schema'
import { APP_CONSTANTS } from '@/shared/constants'
import type { MediaAssetCategory } from '@/shared/enums'

export type MediaAssetRow = typeof mediaAssets.$inferSelect

export async function insertMediaAsset(
  db: AppDatabase,
  input: {
    id: string
    workspaceId: string
    r2Key: string
    category: MediaAssetCategory
    originalName: string
    mimeType: string
    sizeBytes: number
    uploadedBy: string | null
    now: Date
  }
): Promise<void> {
  await db.insert(mediaAssets).values({
    id: input.id,
    workspaceId: input.workspaceId,
    r2Key: input.r2Key,
    category: input.category,
    originalName: input.originalName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    uploadedBy: input.uploadedBy,
    createdAt: input.now,
    updatedAt: input.now
  })
}

export async function findMediaAssetById(
  db: AppDatabase,
  workspaceId: string,
  id: string
): Promise<MediaAssetRow | null> {
  const rows = await db
    .select()
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.id, id),
        eq(mediaAssets.workspaceId, workspaceId),
        isNull(mediaAssets.deletedAt)
      )
    )
    .limit(1)
  return rows[0] ?? null
}

export async function listMediaAssetsCursor(
  db: AppDatabase,
  input: {
    workspaceId: string
    category?: MediaAssetCategory
    q?: string
    cursorCreatedAt?: Date
    cursorId?: string
    limit: number
  }
): Promise<MediaAssetRow[]> {
  const conditions = [eq(mediaAssets.workspaceId, input.workspaceId), isNull(mediaAssets.deletedAt)]
  if (input.category) {
    conditions.push(eq(mediaAssets.category, input.category))
  }
  if (input.q && input.q.trim().length > 0) {
    const escaped = input.q
      .trim()
      .replaceAll('\\', '\\\\')
      .replaceAll('%', '\\%')
      .replaceAll('_', '\\_')
    const pattern = `%${escaped}%`
    conditions.push(sql`${mediaAssets.originalName} LIKE ${pattern} ESCAPE '\\'`)
  }
  if (input.cursorCreatedAt && input.cursorId) {
    const cursorCond = or(
      lt(mediaAssets.createdAt, input.cursorCreatedAt),
      and(eq(mediaAssets.createdAt, input.cursorCreatedAt), lt(mediaAssets.id, input.cursorId))
    )
    if (cursorCond) conditions.push(cursorCond)
  }

  return db
    .select()
    .from(mediaAssets)
    .where(and(...conditions))
    .orderBy(desc(mediaAssets.createdAt), desc(mediaAssets.id))
    .limit(input.limit + 1)
}

export async function getMediaUsageSummary(
  db: AppDatabase,
  workspaceId: string
): Promise<{ totalBytes: number; totalCount: number }> {
  const rows = await db
    .select({
      totalBytes: sql<number>`coalesce(sum(${mediaAssets.sizeBytes}), 0)`,
      totalCount: sql<number>`count(*)`
    })
    .from(mediaAssets)
    .where(and(eq(mediaAssets.workspaceId, workspaceId), isNull(mediaAssets.deletedAt)))
  return {
    totalBytes: Number(rows[0]?.totalBytes ?? 0),
    totalCount: Number(rows[0]?.totalCount ?? 0)
  }
}

export async function softDeleteMediaAssetBatch(
  db: AppDatabase,
  input: {
    asset: MediaAssetRow
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
): Promise<void> {
  const purgeAfter = new Date(input.now.getTime() + APP_CONSTANTS.TRASH_RETENTION_DAYS * 86_400_000)
  await db.batch([
    db
      .update(mediaAssets)
      .set({ deletedAt: input.now, deletedBy: input.actorId, updatedAt: input.now })
      .where(
        and(
          eq(mediaAssets.id, input.asset.id),
          eq(mediaAssets.workspaceId, input.asset.workspaceId)
        )
      ),
    db.insert(trash).values({
      workspaceId: input.asset.workspaceId,
      entityType: 'media_asset',
      entityId: input.asset.id,
      displayName: input.asset.originalName,
      snapshotJson: JSON.stringify({
        r2Key: input.asset.r2Key,
        category: input.asset.category,
        mimeType: input.asset.mimeType,
        sizeBytes: input.asset.sizeBytes
      }),
      deletedBy: input.actorId,
      deletedAt: input.now,
      purgeAfter
    }),
    db.insert(auditLogs).values({
      workspaceId: input.asset.workspaceId,
      eventCategory: 'trash',
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: 'media_asset_soft_deleted',
      entityType: 'media_asset',
      entityId: input.asset.id,
      initialDraftJson: JSON.stringify({
        category: input.asset.category,
        originalName: input.asset.originalName,
        sizeBytes: input.asset.sizeBytes
      }),
      executionStatus: 'success',
      requestId: input.requestId ?? null,
      occurredAt: input.now
    })
  ])
}
