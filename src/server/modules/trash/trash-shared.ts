import 'server-only'
import type { BatchItem } from 'drizzle-orm/batch'
import { ConflictError } from '@/server/api/errors'
import type { AppDatabase } from '@/server/db/client'
import type { WorkspaceAccessContext } from '@/server/modules/auth/auth.types'

export type TrashEntityHandler = {
  cacheNamespace?: (workspaceId: string) => string
  validateRestore: (
    db: AppDatabase,
    workspaceId: string,
    entityId: string,
    actorWorkspace: WorkspaceAccessContext
  ) => Promise<void>
  buildRestore: (
    db: AppDatabase,
    workspaceId: string,
    entityId: string,
    now: Date
  ) => BatchItem<'sqlite'>
  canPurge: (db: AppDatabase, workspaceId: string, entityId: string) => Promise<boolean>
  buildHardDelete: (db: AppDatabase, workspaceId: string, entityId: string) => BatchItem<'sqlite'>
  extractR2Key?: (
    db: AppDatabase,
    workspaceId: string,
    entityId: string,
    snapshotJson: string
  ) => Promise<string | null>
}

export async function assertNoActiveRow(
  query: Promise<Array<{ id: string }>>,
  message: string
): Promise<void> {
  const rows = await query
  if (rows.length > 0) {
    throw new ConflictError(message, 'RESTORE_CONFLICT')
  }
}

export async function hasNoRefs(query: Promise<Array<{ total: number }>>): Promise<boolean> {
  const rows = await query
  return Number(rows[0]?.total ?? 0) === 0
}
