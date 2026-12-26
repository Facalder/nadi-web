'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { toast } from '@/lib/toast'
import { updateUrlSearchParams, useUrlSearchString } from '@/hooks/use-table-state'
import { safeStorage } from '@/lib/safe-storage'

const COLS_EVENT = 'nadi:table-cols'

export type OwnerTableFilterOption = {
  value: string
  label: string
}

export type OwnerTableFilterGroupSpec = {
  key: string
  label: string
  options: readonly OwnerTableFilterOption[]
}

export type OwnerTableFilterDef<T> = OwnerTableFilterGroupSpec & {
  matches: (row: T, selected: readonly string[]) => boolean
}

export type OwnerTableSortDef<T> = {
  value: string
  label: string
  compare: (a: T, b: T) => number
}

export type OwnerTableColumnDef = {
  id: string
  label: string
  defaultVisible?: boolean
}

export type OwnerTableServerPagination = {
  hasPrevious: boolean
  hasMore: boolean
  isLoading?: boolean
  onPrevious: () => void
  onNext: () => void
}

function buildInitialColumns(columns: readonly OwnerTableColumnDef[]): Record<string, boolean> {
  const initial: Record<string, boolean> = {}
  for (const col of columns) {
    initial[col.id] = col.defaultVisible ?? true
  }
  return initial
}

function subscribeCols(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  window.addEventListener(COLS_EVENT, onStoreChange)
  return () => window.removeEventListener(COLS_EVENT, onStoreChange)
}

function usePersistedColumns(storageKey: string, columns: readonly OwnerTableColumnDef[]) {
  const raw = useSyncExternalStore(
    subscribeCols,
    () => safeStorage.get(storageKey),
    () => null
  )
  const visibleCols = useMemo(() => {
    const base = buildInitialColumns(columns)
    if (!raw) return base
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>
      for (const col of columns) {
        if (typeof parsed[col.id] === 'boolean') base[col.id] = parsed[col.id] as boolean
      }
    } catch {
      return base
    }
    return base
  }, [columns, raw])

  const toggleColumn = useCallback(
    (id: string) => {
      const next = { ...visibleCols, [id]: !(visibleCols[id] ?? true) }
      safeStorage.set(storageKey, JSON.stringify(next))
      if (typeof window !== 'undefined') window.dispatchEvent(new Event(COLS_EVENT))
    },
    [storageKey, visibleCols]
  )

  return { visibleCols, toggleColumn }
}

function parseTableUrlState<T>(
  urlSearch: string,
  params: {
    filters: readonly OwnerTableFilterDef<T>[]
    sortOptions: readonly OwnerTableSortDef<T>[]
    defaultSortBy: string
    defaultSortDir: 'asc' | 'desc'
    defaultPageSize: number
  }
) {
  const sp = new URLSearchParams(urlSearch)
  const urlQuery = sp.get('q') ?? ''
  const selectedFilters: Record<string, string[]> = {}
  for (const def of params.filters) {
    const raw = sp.get(`f_${def.key}`)
    if (!raw) continue
    const validOptions = new Set(def.options.map((o) => o.value))
    const parsed = raw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0 && (validOptions.size === 0 || validOptions.has(item)))
    if (parsed.length > 0) selectedFilters[def.key] = Array.from(new Set(parsed))
  }
  const rawSort = sp.get('sort')
  const sortBy =
    rawSort && params.sortOptions.some((s) => s.value === rawSort) ? rawSort : params.defaultSortBy
  const rawDir = sp.get('dir')
  const sortDir: 'asc' | 'desc' =
    rawDir === 'asc' || rawDir === 'desc' ? rawDir : params.defaultSortDir
  const rawPage = Number(sp.get('page'))
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1
  const rawSize = Number(sp.get('size'))
  const pageSize =
    Number.isInteger(rawSize) && rawSize >= 5 && rawSize <= 100 ? rawSize : params.defaultPageSize
  return { urlQuery, selectedFilters, sortBy, sortDir, page, pageSize }
}

function filterAndSortRows<T>(
  rows: readonly T[],
  activeSearch: string,
  matchesSearch: (row: T, query: string) => boolean,
  filters: readonly OwnerTableFilterDef<T>[],
  selectedFilters: Record<string, string[]>,
  sortOptions: readonly OwnerTableSortDef<T>[],
  sortBy: string,
  sortDir: 'asc' | 'desc'
): T[] {
  const q = activeSearch.trim().toLowerCase()
  const next = rows.filter((row) => {
    if (q && !matchesSearch(row, q)) return false
    for (const def of filters) {
      const selected = selectedFilters[def.key] ?? []
      if (selected.length > 0 && !def.matches(row, selected)) return false
    }
    return true
  })
  const activeSort = sortOptions.find((item) => item.value === sortBy) ?? sortOptions[0]
  if (!activeSort) return next
  return [...next].sort((a, b) =>
    sortDir === 'asc' ? activeSort.compare(a, b) : activeSort.compare(b, a)
  )
}

type UseOwnerTableStateParams<T> = {
  searchName: string
  rows: readonly T[]
  searchValue?: string
  onSearchValueChange?: (value: string) => void
  matchesSearch: (row: T, query: string) => boolean
  filters: readonly OwnerTableFilterDef<T>[]
  sortOptions: readonly OwnerTableSortDef<T>[]
  defaultSortBy: string
  defaultSortDir: 'asc' | 'desc'
  columns: readonly OwnerTableColumnDef[]
  defaultPageSize: number
  isRefreshing: boolean
  isError: boolean
  onRefresh?: () => void
}

export function useOwnerTableState<T>(params: UseOwnerTableStateParams<T>) {
  const { rows, searchValue, onSearchValueChange, matchesSearch, filters, sortOptions } = params
  const { searchName, columns } = params
  const { defaultSortBy, defaultSortDir, defaultPageSize, isRefreshing, isError, onRefresh } =
    params
  const urlSearch = useUrlSearchString()
  const urlState = useMemo(
    () =>
      parseTableUrlState(urlSearch, {
        filters,
        sortOptions,
        defaultSortBy,
        defaultSortDir,
        defaultPageSize
      }),
    [urlSearch, filters, sortOptions, defaultSortBy, defaultSortDir, defaultPageSize]
  )
  const { visibleCols, toggleColumn } = usePersistedColumns(`table_cols:${searchName}`, columns)
  const [dataRevision, setDataRevision] = useState(0)
  const wasRefreshingRef = useRef(false)
  const manualRefreshRef = useRef(false)

  useEffect(() => {
    if (wasRefreshingRef.current && !isRefreshing) {
      setDataRevision((prev) => prev + 1)
      if (manualRefreshRef.current) {
        manualRefreshRef.current = false
        if (!isError) toast.success('Data berhasil dimuat ulang.')
      }
    }
    wasRefreshingRef.current = isRefreshing
  }, [isRefreshing, isError])

  const handleRefresh = useCallback(() => {
    if (!onRefresh) return
    manualRefreshRef.current = true
    onRefresh()
  }, [onRefresh])

  const activeSearch = searchValue ?? urlState.urlQuery
  const bump = () => setDataRevision((prev) => prev + 1)
  const filtered = useMemo(
    () =>
      filterAndSortRows(
        rows,
        activeSearch,
        matchesSearch,
        filters,
        urlState.selectedFilters,
        sortOptions,
        urlState.sortBy,
        urlState.sortDir
      ),
    [rows, activeSearch, matchesSearch, filters, urlState, sortOptions]
  )
  const currentPage = Math.min(
    urlState.page,
    Math.max(1, Math.ceil(filtered.length / urlState.pageSize))
  )
  const pageRows = useMemo(
    () => filtered.slice((currentPage - 1) * urlState.pageSize, currentPage * urlState.pageSize),
    [currentPage, filtered, urlState.pageSize]
  )
  const activeFilterCount = Object.values(urlState.selectedFilters).flat().length

  return {
    activeSearch,
    selectedFilters: urlState.selectedFilters,
    activeFilterCount,
    hasActiveCriteria: activeSearch.trim().length > 0 || activeFilterCount > 0,
    sortBy: urlState.sortBy,
    sortDir: urlState.sortDir,
    pageSize: urlState.pageSize,
    visibleCols,
    dataRevision,
    filtered,
    currentPage,
    pageRows,
    handleRefresh,
    handleSearchChange: (next: string) => {
      if (onSearchValueChange) onSearchValueChange(next)
      else updateUrlSearchParams({ q: next.length > 0 ? next : null, page: null })
    },
    handleToggleFilter: (key: string, value: string) => {
      const curr = urlState.selectedFilters[key] ?? []
      const nextList = curr.includes(value) ? curr.filter((i) => i !== value) : [...curr, value]
      updateUrlSearchParams({
        [`f_${key}`]: nextList.length > 0 ? nextList.join(',') : null,
        page: null
      })
      bump()
    },
    handleResetFilters: () => {
      const patch: Record<string, string | null> = { page: null }
      for (const def of filters) patch[`f_${def.key}`] = null
      updateUrlSearchParams(patch)
      bump()
    },
    handleSortChange: (next: string) => {
      updateUrlSearchParams({ sort: next === defaultSortBy ? null : next })
      bump()
    },
    handleSortDirChange: (next: 'asc' | 'desc') => {
      updateUrlSearchParams({ dir: next === defaultSortDir ? null : next })
      bump()
    },
    handleToggleColumn: toggleColumn,
    handlePageChange: (next: number) => {
      updateUrlSearchParams({ page: next <= 1 ? null : String(next) })
      bump()
    },
    handlePageSizeChange: (nextSize: number) => {
      updateUrlSearchParams({
        size: nextSize === defaultPageSize ? null : String(nextSize),
        page: null
      })
      bump()
    }
  }
}
