import 'server-only'
import { and, desc, eq, isNull, or, sql, type SQL } from 'drizzle-orm'
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core'
import type { AppDatabase } from '@/server/db/client'
import { user, workspaces } from '@/server/db/schema'

function buildTokenCondition(
  columns: readonly SQLiteColumn[],
  patterns: readonly string[]
): SQL | undefined {
  const perToken: SQL[] = []
  for (const pattern of patterns) {
    const cond = or(...columns.map((col) => sql`${col} LIKE ${pattern} ESCAPE '\\'`))
    if (cond) perToken.push(cond)
  }
  return perToken.length > 0 ? and(...perToken) : undefined
}

export async function searchPlatformBatch(
  db: AppDatabase,
  patterns: readonly string[],
  candidateLimit: number
) {
  if (patterns.length === 0) {
    return { workspaces: [], users: [] }
  }
  const wsFilter = buildTokenCondition([workspaces.name, workspaces.slug, user.email], patterns)
  const userFilter = buildTokenCondition([user.name, user.email], patterns)
  const [wsRows, userRows] = await db.batch([
    db
      .select({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
        ownerEmail: user.email,
        status: workspaces.status,
        businessType: workspaces.businessType
      })
      .from(workspaces)
      .innerJoin(user, eq(workspaces.ownerId, user.id))
      .where(and(isNull(workspaces.deletedAt), wsFilter))
      .orderBy(desc(workspaces.createdAt))
      .limit(candidateLimit),
    db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      })
      .from(user)
      .where(and(isNull(user.deletedAt), userFilter))
      .orderBy(desc(user.createdAt))
      .limit(candidateLimit)
  ])
  return { workspaces: wsRows, users: userRows }
}
