import 'server-only'
import { z } from 'zod'
import { BadRequestError, ForbiddenError, ServiceUnavailableError } from '@/server/api/errors'
import { getCacheStore } from '@/server/cache'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import { createDbClient, type AppDatabase } from '@/server/db/client'
import { getServerEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'
import { getLogger } from '@/server/logging/logger'
import type { AuthActor, WorkspaceAccessContext } from '@/server/modules/auth/auth.types'
import type { CursorPage } from '@/shared/api-contract'

export function requireDb(bindings: RuntimeBindings): AppDatabase {
  if (!bindings.DB) {
    throw new ServiceUnavailableError('Database binding DB belum terkonfigurasi')
  }
  return createDbClient(bindings.DB)
}

export function requireActiveWorkspace(actor: AuthActor): WorkspaceAccessContext {
  if (!actor.workspace) {
    throw new ForbiddenError('Toko aktif tidak ditemukan', 'WORKSPACE_REQUIRED')
  }
  return actor.workspace
}

export async function bumpModuleCache(namespace: string, bindings: RuntimeBindings): Promise<void> {
  try {
    await getCacheStore(bindings.CACHE_KV, bindings).bumpVersion(namespace)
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
  return new Date(now.getTime() + getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS * 86_400_000)
}

export function computeProposalExpiryDate(now: Date, bindings?: Record<string, unknown>): Date {
  return new Date(now.getTime() + getServerEnv(bindings).AI_PROPOSAL_TTL_HOURS * 3_600_000)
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

export function utcOffsetMs(now: Date, timezone: string): number {
  const options: Intl.DateTimeFormatOptions = {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }
  let clock: string
  try {
    clock = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: timezone }).format(now)
  } catch {
    clock = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'Asia/Jakarta' }).format(now)
  }
  const [hour, minute] = clock.split(':').map(Number)
  const midnight = Date.parse(`${formatBusinessDate(now, timezone)}T00:00:00Z`)
  const wholeMinute = now.getTime() - (now.getTime() % 60_000)
  return midnight + (hour * 60 + minute) * 60_000 - wholeMinute
}

const uuidHeaderSchema = z.string().uuid()

export function parseIdempotencyKeyHeader(raw: string | undefined): string | null {
  if (!raw) {
    return null
  }
  const parsed = uuidHeaderSchema.safeParse(raw.trim())
  if (!parsed.success) {
    throw new BadRequestError(
      'Header Idempotency-Key harus berupa UUID valid',
      'INVALID_IDEMPOTENCY_KEY'
    )
  }
  return parsed.data
}

export async function deriveScopedId(scope: string, key: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${scope}:${key}`)
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  digest[6] = (digest[6] & 0x0f) | 0x50
  digest[8] = (digest[8] & 0x3f) | 0x80
  const hex = Array.from(digest.subarray(0, 16))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}

export function isSqlitePrimaryKeyConflict(error: unknown): boolean {
  const text =
    error instanceof Error ? `${error.message} ${String(error.cause ?? '')}` : String(error ?? '')
  return text.includes('SQLITE_CONSTRAINT_PRIMARYKEY') || text.includes('UNIQUE constraint failed')
}

export function buildLikePattern(raw: string | undefined): string | null {
  const trimmed = raw?.trim() ?? ''
  if (!trimmed) {
    return null
  }
  const escaped = trimmed.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_')
  return `%${escaped}%`
}
