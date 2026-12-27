'use client'

import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useCallback, useState } from 'react'
import { SUPPRESS_GLOBAL_ERROR_TOAST } from '@/lib/api-feedback'
import { sanitizeSearchText } from '@/shared/search-query'
import { fetchAdminSearch, fetchWorkspaceSearch } from '../api/search.api'

const RECENT_STORAGE_PREFIX = 'nadi:search:recent:'
const MAX_RECENT_QUERIES = 5

export const searchQueryKeys = {
  all: ['search'] as const,
  workspace: (workspaceId: string, q: string) =>
    [...searchQueryKeys.all, 'workspace', workspaceId, q] as const,
  admin: (q: string) => [...searchQueryKeys.all, 'admin', q] as const
}

export function useWorkspaceSearchQuery(
  workspaceId: string | undefined,
  rawQuery: string,
  enabled: boolean
) {
  const q = sanitizeSearchText(rawQuery)
  const active = Boolean(workspaceId) && enabled && q.length >= 2
  return useQuery({
    queryKey: searchQueryKeys.workspace(workspaceId ?? '', q),
    queryFn: ({ signal }) => fetchWorkspaceSearch({ q, limit: 5 }, signal),
    enabled: active,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    meta: SUPPRESS_GLOBAL_ERROR_TOAST
  })
}

export function useAdminSearchQuery(rawQuery: string, enabled: boolean) {
  const q = sanitizeSearchText(rawQuery)
  const active = enabled && q.length >= 2
  return useQuery({
    queryKey: searchQueryKeys.admin(q),
    queryFn: ({ signal }) => fetchAdminSearch({ q, limit: 5 }, signal),
    enabled: active,
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    meta: SUPPRESS_GLOBAL_ERROR_TOAST
  })
}

function readRecentList(storageKey: string): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is string => typeof item === 'string' && item.trim().length > 0
    )
  } catch {
    return []
  }
}

export function useRecentSearches(scopeKey: string) {
  const storageKey = `${RECENT_STORAGE_PREFIX}${scopeKey}`
  const [items, setItems] = useState<string[]>(() => readRecentList(storageKey))

  const pushRecent = useCallback(
    (rawQuery: string) => {
      const clean = sanitizeSearchText(rawQuery)
      if (clean.length < 2) return
      setItems((prev) => {
        const next = [
          clean,
          ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())
        ].slice(0, MAX_RECENT_QUERIES)
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next))
        } catch {
          return next
        }
        return next
      })
    },
    [storageKey]
  )

  const clearRecent = useCallback(() => {
    setItems([])
    try {
      window.localStorage.removeItem(storageKey)
    } catch {
      return
    }
  }, [storageKey])

  return { items, pushRecent, clearRecent }
}
