import 'server-only'
import {
  buildCursorPage,
  buildLikePattern,
  decodeTimestampCursor,
  requireDb
} from '@/server/api/module-helpers'
import { isUserBanned } from '@/server/auth/better-auth-hooks'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import type { CursorPage } from '@/shared/api-contract'
import type {
  AdminAuditDto,
  AdminUserDto,
  ListAdminAuditQuery,
  ListAdminUsersQuery
} from '@/shared/monitoring-schemas'
import { listAuditPage, listUsersPage, loadUserStats } from './admin-people.repository'

const DEFAULT_LIMIT = 20

export async function listPlatformUsers(
  query: ListAdminUsersQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<AdminUserDto>> {
  const db = requireDb(bindings)
  const now = new Date()
  const limit = query.limit ?? DEFAULT_LIMIT
  const rows = await listUsersPage(db, {
    pattern: buildLikePattern(query.q),
    status: query.status,
    limit,
    cursor: query.cursor ? decodeTimestampCursor(query.cursor) : null,
    now
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.createdAt, id: row.id }))
  const stats = await loadUserStats(
    db,
    page.items.map((row) => row.id)
  )
  return {
    ...page,
    items: page.items.map((row) => {
      const blocked = isUserBanned(row, now)
      return {
        id: row.id,
        name: row.name,
        email: row.email,
        role: row.role,
        emailVerified: row.emailVerified,
        blocked,
        blockReason: blocked ? row.banReason : null,
        ownedStoresCount: stats.owned.get(row.id) ?? 0,
        joinedStoresCount: stats.joined.get(row.id) ?? 0,
        lastActiveAt: stats.lastActive.get(row.id)?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString()
      }
    })
  }
}

export async function listPlatformAudit(
  query: ListAdminAuditQuery,
  bindings: RuntimeBindings
): Promise<CursorPage<AdminAuditDto>> {
  const limit = query.limit ?? DEFAULT_LIMIT
  const rows = await listAuditPage(requireDb(bindings), {
    category: query.category,
    limit,
    cursor: query.cursor ? decodeTimestampCursor(query.cursor) : null
  })
  const page = buildCursorPage(rows, limit, (row) => ({ timestamp: row.occurredAt, id: row.id }))
  return {
    ...page,
    items: page.items.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }))
  }
}
