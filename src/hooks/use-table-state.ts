'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { safeStorage } from '@/lib/safe-storage'

const URL_PARAMS_EVENT = 'nadi:url-params'
const STORAGE_SYNC_EVENT = 'nadi:storage-sync'

function subscribeUrlSearch(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener('popstate', onStoreChange)
  window.addEventListener(URL_PARAMS_EVENT, onStoreChange)
  return () => {
    window.removeEventListener('popstate', onStoreChange)
    window.removeEventListener(URL_PARAMS_EVENT, onStoreChange)
  }
}

function getUrlSearchSnapshot(): string {
  return typeof window === 'undefined' ? '' : window.location.search
}

function getServerUrlSearchSnapshot(): string {
  return ''
}

export function useUrlSearchString(): string {
  return useSyncExternalStore(subscribeUrlSearch, getUrlSearchSnapshot, getServerUrlSearchSnapshot)
}

export function updateUrlSearchParams(patch: Record<string, string | null>): void {
  if (typeof window === 'undefined') return
  const params = new URLSearchParams(window.location.search)
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === '') params.delete(key)
    else params.set(key, value)
  }
  const nextQuery = params.toString()
  const nextSearch = nextQuery ? `?${nextQuery}` : ''
  if (nextSearch === window.location.search) return
  const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`
  window.history.replaceState(window.history.state, '', nextUrl)
  window.dispatchEvent(new Event(URL_PARAMS_EVENT))
}

export function useUrlParamState<T extends string>(
  key: string,
  defaultValue: T,
  allowedValues?: readonly T[]
): [T, (next: T) => void] {
  const search = useUrlSearchString()
  const raw = new URLSearchParams(search).get(key)
  const isValid =
    raw !== null && raw.length > 0 && (!allowedValues || allowedValues.includes(raw as T))
  const value = isValid ? (raw as T) : defaultValue

  const setValue = useCallback(
    (next: T) => {
      updateUrlSearchParams({ [key]: next === defaultValue ? null : next })
    },
    [defaultValue, key]
  )

  return [value, setValue]
}

export function useUrlSearchValue(key = 'q'): [string, (next: string) => void] {
  const search = useUrlSearchString()
  const value = new URLSearchParams(search).get(key) ?? ''
  const setValue = useCallback(
    (next: string) => {
      updateUrlSearchParams({ [key]: next.length > 0 ? next : null, page: null })
    },
    [key]
  )
  return [value, setValue]
}

function subscribeStorage(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener('storage', onStoreChange)
  window.addEventListener(STORAGE_SYNC_EVENT, onStoreChange)
  return () => {
    window.removeEventListener('storage', onStoreChange)
    window.removeEventListener(STORAGE_SYNC_EVENT, onStoreChange)
  }
}

export function usePersistedBoolean(
  storageKey: string,
  defaultValue: boolean
): [boolean, (next: boolean | ((prev: boolean) => boolean)) => void] {
  const raw = useSyncExternalStore(
    subscribeStorage,
    () => safeStorage.get(storageKey),
    () => null
  )
  const value = raw === null ? defaultValue : raw === 'true'
  const setValue = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const current = safeStorage.get(storageKey)
      const resolvedCurrent = current === null ? defaultValue : current === 'true'
      const target = typeof next === 'function' ? next(resolvedCurrent) : next
      safeStorage.set(storageKey, String(target))
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event(STORAGE_SYNC_EVENT))
      }
    },
    [defaultValue, storageKey]
  )
  return [value, setValue]
}

export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [delayMs, value])

  return debounced
}

export function useCursorStack() {
  const [history, setHistory] = useState<Array<string | undefined>>([undefined])
  const currentCursor = history.at(-1)

  return {
    currentCursor,
    hasPrevious: history.length > 1,
    goNext: (nextCursor: string | null) => {
      if (!nextCursor) return
      setHistory((prev) => [...prev, nextCursor])
    },
    goPrevious: () => {
      setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
    },
    reset: () => {
      setHistory([undefined])
    }
  }
}
