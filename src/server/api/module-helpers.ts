import 'server-only'
import { ForbiddenError, ServiceUnavailableError } from '@/server/api/errors'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { createDbClient, type AppDatabase } from '@/server/db/client'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import { APP_CONSTANTS } from '@/shared/constants'

export function requireDb(bindings: RuntimeBindings): AppDatabase {
  if (!bindings.DB) {
    throw new ServiceUnavailableError('Database binding DB belum terkonfigurasi')
  }
  return createDbClient(bindings.DB)
}

export function requireActiveWorkspace(actor: AuthActor): WorkspaceAccessContext {
  if (!actor.workspace) {
    throw new ForbiddenError('Workspace aktif tidak ditemukan', 'WORKSPACE_REQUIRED')
  }
  return actor.workspace
}

export async function bumpRbacCache(workspaceId: string, bindings: RuntimeBindings): Promise<void> {
  try {
    await getCacheStore(bindings.CACHE_KV).bumpVersion(`rbac:${workspaceId}`)
  } catch (error) {
    getLogger().warn({ err: error, workspaceId }, 'Gagal invalidasi cache RBAC workspace')
  }
}

export function slugifyKebab(value: string, fallback: string): string {
  const lower = value.trim().toLowerCase()
  let out = ''
  let prevDash = true
  for (const ch of lower) {
    const isAlphaNum = (ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9')
    if (isAlphaNum) {
      out += ch
      prevDash = false
    } else if (!prevDash) {
      out += '-'
      prevDash = true
    }
    if (out.length >= 48) {
      break
    }
  }
  const cleaned = out.endsWith('-') ? out.slice(0, -1) : out
  return cleaned || fallback
}

export function computeTrashPurgeDate(now: Date): Date {
  return new Date(now.getTime() + APP_CONSTANTS.TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000)
}
