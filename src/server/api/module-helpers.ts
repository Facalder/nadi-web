import 'server-only'
import { BadRequestError, ForbiddenError, ServiceUnavailableError } from '@/server/api/errors'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { createDbClient, type AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'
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

export async function bumpModuleCache(namespace: string, bindings: RuntimeBindings): Promise<void> {
  try {
    await getCacheStore(bindings.CACHE_KV).bumpVersion(namespace)
  } catch (error) {
    getLogger().warn({ err: error, namespace }, 'Gagal invalidasi cache modul')
  }
}

export async function bumpRbacCache(workspaceId: string, bindings: RuntimeBindings): Promise<void> {
  await bumpModuleCache(`rbac:${workspaceId}`, bindings)
}

export function resolvePageLimit(
  requestedLimit: number | undefined,
  bindings: RuntimeBindings
): number {
  const env = getServerEnv(bindings)
  const raw = requestedLimit ?? env.DB_DEFAULT_PAGE_LIMIT
  return Math.max(1, Math.min(raw, env.DB_MAX_PAGE_LIMIT))
}

export function decodeTimestampCursor(cursor: string): { timestamp: Date; id: string } {
  const parts = cursor.split('_')
  if (parts.length !== 2) {
    throw new BadRequestError('Cursor pagination tidak valid', 'INVALID_CURSOR')
  }
  const timestampMs = Number(parts[0])
  const id = parts[1]
  if (!Number.isFinite(timestampMs) || timestampMs <= 0 || !id) {
    throw new BadRequestError('Cursor pagination tidak valid', 'INVALID_CURSOR')
  }
  return { timestamp: new Date(timestampMs), id }
}

export function encodeTimestampCursor(timestamp: Date, id: string): string {
  return `${timestamp.getTime()}_${id}`
}

export function buildCursorPage<T>(
  rows: T[],
  limit: number,
  getCursor: (item: T) => { timestamp: Date; id: string }
): CursorPage<T> {
  const hasMore = rows.length > limit
  const items = hasMore ? rows.slice(0, limit) : rows
  const last = items.at(-1)
  if (!hasMore || !last) {
    return { items, nextCursor: null, hasMore: false }
  }
  const cursor = getCursor(last)
  return {
    items,
    nextCursor: encodeTimestampCursor(cursor.timestamp, cursor.id),
    hasMore: true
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

export function formatBusinessDate(date: Date, timezone = 'Asia/Jakarta'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date)
  }
}
