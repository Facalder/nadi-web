import 'server-only'
import { getServerEnv } from '@/server/env'
import { getLogger } from '@/server/logging/logger'
import type { LlmWebSearchResult } from './types'

const TAVILY_ENDPOINT = 'https://api.tavily.com/search'
const WEB_SEARCH_TIMEOUT_MS = 5000

type TavilyResponse = {
  results?: Array<{
    title?: unknown
    url?: unknown
    content?: unknown
  }>
}

function sanitizeText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return ''
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxLength)
}

function sanitizeHttpUrl(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  try {
    const parsed = new URL(raw.trim())
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return ''
    return parsed.toString().slice(0, 240)
  } catch {
    return ''
  }
}

export async function searchWebGrounding(
  query: string,
  envOverrides?: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch
): Promise<LlmWebSearchResult[]> {
  const cleanQuery = query.replace(/\s+/g, ' ').trim().slice(0, 240)
  if (cleanQuery.length < 3) return []

  const env = getServerEnv(envOverrides)
  if (!env.AI_WEB_SEARCH_ENABLED || !env.TAVILY_API_KEY.trim()) {
    return []
  }

  try {
    const response = await fetchImpl(TAVILY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: env.TAVILY_API_KEY.trim(),
        query: cleanQuery,
        search_depth: 'basic',
        max_results: 5,
        include_answer: false
      }),
      signal: AbortSignal.timeout(WEB_SEARCH_TIMEOUT_MS)
    })
    if (!response.ok) {
      getLogger().warn({ status: response.status }, 'Pencarian web Tavily gagal')
      return []
    }
    const payload = (await response.json()) as TavilyResponse
    const rows = Array.isArray(payload.results) ? payload.results : []
    return rows
      .map((item) => ({
        title: sanitizeText(item.title, 120),
        url: sanitizeHttpUrl(item.url),
        snippet: sanitizeText(item.content, 280)
      }))
      .filter((item) => item.title.length > 0 && item.snippet.length > 0)
      .slice(0, 5)
  } catch (error) {
    getLogger().warn({ err: error }, 'Pencarian web Tavily tidak tersedia')
    return []
  }
}
