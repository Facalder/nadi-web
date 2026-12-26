import 'server-only'
import { requireDb } from '@/server/api/module-helpers'
import type { RuntimeBindings } from '@/server/cloudflare/context'
import {
  buildTokenLikePatterns,
  sanitizeSearchText,
  scoreFieldMatch,
  tokenizeSearchQuery
} from '@/shared/search-query'
import { searchPlatformBatch } from './admin-search.repository'
import type { AdminSearchResultDto } from './admin.types'

export async function searchPlatform(
  input: { q: string; limit: number },
  bindings: RuntimeBindings
): Promise<AdminSearchResultDto> {
  const query = sanitizeSearchText(input.q)
  const tokens = tokenizeSearchQuery(query)
  if (tokens.length === 0) {
    return { query, workspaces: [], users: [] }
  }
  const raw = await searchPlatformBatch(
    requireDb(bindings),
    buildTokenLikePatterns(query),
    Math.min(input.limit * 2, 16)
  )
  const workspaces = raw.workspaces
    .map((ws) => ({
      ...ws,
      score: scoreFieldMatch(query, tokens, ws.name, `${ws.slug} ${ws.ownerEmail}`)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, input.limit)

  const users = raw.users
    .map((u) => ({
      ...u,
      score: scoreFieldMatch(query, tokens, u.name, u.email)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, input.limit)

  return { query, workspaces, users }
}
