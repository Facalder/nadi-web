import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { getLogger } from '@/server/logging/logger'
import {
  deleteSessionsBatch,
  findActiveSessions,
  findOwnedSession,
  touchSessionActivity
} from './auth.repository'
import type { AccountDevice, AuthActor } from './auth.types'

const ACTIVITY_WRITE_INTERVAL_MS = 60_000
const ACTIVE_NOW_WINDOW_MS = 120_000

export function recordSessionActivity(
  bindings: RuntimeBindings,
  record: { id: string; lastActiveAt?: Date | string | null },
  waitUntil?: (promise: Promise<unknown>) => void
): void {
  const now = new Date()
  const lastMs = record.lastActiveAt ? new Date(record.lastActiveAt).getTime() : 0
  if (now.getTime() - lastMs < ACTIVITY_WRITE_INTERVAL_MS) return
  const task = touchSessionActivity(requireDb(bindings), record.id, now).catch((error) => {
    getLogger().warn({ err: error }, 'Gagal mencatat aktivitas sesi')
  })
  if (waitUntil) {
    waitUntil(task)
  } else {
    void task
  }
}

export async function listAccountDevices(
  actor: AuthActor,
  bindings: RuntimeBindings
): Promise<AccountDevice[]> {
  const now = new Date()
  const rows = await findActiveSessions(requireDb(bindings), actor.userId, now)
  return rows.map((row) => ({
    id: row.id,
    userAgent: row.userAgent,
    ipAddress: row.ipAddress,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    lastActiveAt: row.lastActiveAt?.toISOString() ?? null,
    isCurrent: row.id === actor.sessionId,
    isActiveNow: Boolean(
      row.lastActiveAt && now.getTime() - row.lastActiveAt.getTime() < ACTIVE_NOW_WINDOW_MS
    )
  }))
}

async function removeSessions(
  actor: AuthActor,
  targetSessionId: string | null,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ revoked: true }> {
  await deleteSessionsBatch(requireDb(bindings), {
    userId: actor.userId,
    currentSessionId: actor.sessionId,
    targetSessionId,
    workspaceId: actor.activeWorkspaceId,
    actorRole: actor.workspace?.roleSlug ?? actor.role,
    requestId
  })
  return { revoked: true }
}

export async function revokeAccountDevice(
  actor: AuthActor,
  sessionId: string,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ revoked: true }> {
  const owned = await findOwnedSession(requireDb(bindings), actor.userId, sessionId)
  if (!owned || sessionId === actor.sessionId) {
    throw new NotFoundError('Perangkat tidak ditemukan', 'DEVICE_NOT_FOUND')
  }
  return removeSessions(actor, sessionId, bindings, requestId)
}

export async function revokeOtherDevices(
  actor: AuthActor,
  bindings: RuntimeBindings,
  requestId?: string
): Promise<{ revoked: true }> {
  return removeSessions(actor, null, bindings, requestId)
}
