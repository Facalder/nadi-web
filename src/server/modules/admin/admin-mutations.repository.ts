import 'server-only'
import { eq } from 'drizzle-orm'
import type { AppDatabase } from '@/server/db/client'
import { auditLogs, workspaces } from '@/server/db/schema'
import type { WorkspaceStatus } from '@/shared/enums'

export async function updateWorkspaceStatusBatch(
  db: AppDatabase,
  options: {
    workspaceId: string
    nextStatus: WorkspaceStatus
    suspendedReason: string | null
    actorId: string
    actorRole: string
    requestId?: string
    now: Date
  }
) {
  await db.batch([
    db
      .update(workspaces)
      .set({
        status: options.nextStatus,
        suspendedReason: options.suspendedReason,
        updatedAt: options.now
      })
      .where(eq(workspaces.id, options.workspaceId)),
    db.insert(auditLogs).values({
      workspaceId: options.workspaceId,
      requestId: options.requestId ?? null,
      eventCategory: 'platform',
      action:
        options.nextStatus === 'suspended'
          ? 'platform.workspace_suspended'
          : 'platform.workspace_reactivated',
      entityType: 'workspace',
      entityId: options.workspaceId,
      actorId: options.actorId,
      actorRole: options.actorRole,
      executionStatus: options.nextStatus,
      occurredAt: options.now
    })
  ])
}
