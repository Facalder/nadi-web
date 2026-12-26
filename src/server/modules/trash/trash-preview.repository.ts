import 'server-only'
import { and, eq } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { dataImports, mediaAssets, user } from '@/server/db/schema'

export async function findTrashedMedia(db: AppDatabase, workspaceId: string, assetId: string) {
  const rows = await db
    .select({
      r2Key: mediaAssets.r2Key,
      mimeType: mediaAssets.mimeType,
      originalName: mediaAssets.originalName,
      sizeBytes: mediaAssets.sizeBytes
    })
    .from(mediaAssets)
    .where(and(eq(mediaAssets.id, assetId), eq(mediaAssets.workspaceId, workspaceId)))
    .limit(1)
  return rows[0] ?? null
}

export async function findTrashedImport(db: AppDatabase, workspaceId: string, importId: string) {
  const rows = await db
    .select({
      r2ObjectKey: dataImports.r2ObjectKey,
      originalFilename: dataImports.originalFilename
    })
    .from(dataImports)
    .where(and(eq(dataImports.id, importId), eq(dataImports.workspaceId, workspaceId)))
    .limit(1)
  return rows[0] ?? null
}

export async function findUserName(db: AppDatabase, userId: string): Promise<string | null> {
  const rows = await db.select({ name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  return rows[0]?.name ?? null
}
