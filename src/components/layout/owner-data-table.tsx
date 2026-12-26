'use client'

import { Fragment, type ReactNode } from 'react'
import {
  OwnerTableEmptyRow,
  ServerBatchControls,
  TableFilterPopoverBody
} from '@/components/layout/owner-table-cells'
import {
  useOwnerTableState,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableServerPagination,
  type OwnerTableSortDef
} from '@/components/layout/use-owner-table-state'
import { DataErrorState, DataLoadingState, StaleDataNotice } from '@/components/layout/state-views'
import { Table, TableBody, TableHeader, TablePagination, TableToolbar } from '@/components/ui/table'

export type {
  OwnerTableColumnDef,
  OwnerTableFilterDef,
  OwnerTableServerPagination,
  OwnerTableSortDef
}

type OwnerDataTableProps<T> = {
  rows: readonly T[]
  getRowId: (row: T) => string
  searchName: string
  searchPlaceholder: string
  matchesSearch: (row: T, query: string) => boolean
  searchValue?: string
  onSearchValueChange?: (value: string) => void
  filters?: readonly OwnerTableFilterDef<T>[]
  sortOptions: readonly OwnerTableSortDef<T>[]
  defaultSortBy: string
  defaultSortDir?: 'asc' | 'desc'
  columns: readonly OwnerTableColumnDef[]
  pinnedColumnsCount?: number
  hasActionsColumn?: boolean
  renderHeader: (visibleCols: Record<string, boolean>) => ReactNode
  renderRow: (row: T, visibleCols: Record<string, boolean>) => ReactNode
  isLoading?: boolean
  isError?: boolean
  onRetry?: () => void
  isRefreshing?: boolean
  onRefresh?: () => void
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  toolbarActions?: ReactNode
  pageSizeOptions?: number[]
  defaultPageSize?: number
  serverPagination?: OwnerTableServerPagination
}

function renderDataContent<T>({
  hasRows,
  isLoading,
  isError,
  onRetry,
  isRefreshing,
  state,
  colSpan,
  renderHeader,
  renderRow,
  getRowId,
  emptyTitle,
  emptyDescription,
  emptyAction,
  pageSizeOptions,
  serverPagination
}: {
  hasRows: boolean
  isLoading: boolean
  isError: boolean
  onRetry?: () => void
  isRefreshing: boolean
  state: ReturnType<typeof useOwnerTableState<T>>
  colSpan: number
  renderHeader: (visibleCols: Record<string, boolean>) => ReactNode
  renderRow: (row: T, visibleCols: Record<string, boolean>) => ReactNode
  getRowId: (row: T) => string
  emptyTitle: string
  emptyDescription: string
  emptyAction?: ReactNode
  pageSizeOptions: number[]
  serverPagination?: OwnerTableServerPagination
}) {
  if (isLoading) return <DataLoadingState />
  if (isError && !hasRows) return <DataErrorState onRetry={onRetry} />
  return (
    <>
      {isError && <StaleDataNotice onRetry={onRetry} />}
      <div className="relative min-w-0">
        <Table>
          <TableHeader>{renderHeader(state.visibleCols)}</TableHeader>
          <TableBody isRefreshing={isRefreshing} animateRows={state.dataRevision > 0}>
            {state.pageRows.length === 0 ? (
              <OwnerTableEmptyRow
                colSpan={colSpan}
                hasActiveCriteria={state.hasActiveCriteria}
                emptyTitle={emptyTitle}
                emptyDescription={emptyDescription}
                emptyAction={emptyAction}
                onResetAll={() => {
                  state.handleSearchChange('')
                  state.handleResetFilters()
                }}
              />
            ) : (
              state.pageRows.map((row) => (
                <Fragment key={`${getRowId(row)}-${state.dataRevision}`}>
                  {renderRow(row, state.visibleCols)}
                </Fragment>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <TablePagination
        page={state.currentPage}
        pageSize={state.pageSize}
        totalItems={state.filtered.length}
        pageSizeOptions={pageSizeOptions}
        onPageChange={state.handlePageChange}
        onPageSizeChange={state.handlePageSizeChange}
      />
      {serverPagination && <ServerBatchControls serverPagination={serverPagination} />}
    </>
  )
}

export function OwnerDataTable<T>(props: OwnerDataTableProps<T>) {
  const {
    rows,
    getRowId,
    searchName,
    searchPlaceholder,
    matchesSearch,
    searchValue,
    onSearchValueChange,
    filters = [],
    sortOptions,
    defaultSortBy,
    defaultSortDir = 'desc',
    columns,
    pinnedColumnsCount = 1,
    hasActionsColumn = false,
    renderHeader,
    renderRow,
    isLoading = false,
    isError = false,
    onRetry,
    isRefreshing = false,
    onRefresh,
    emptyTitle = 'Belum ada data',
    emptyDescription = 'Data akan muncul di sini setelah ditambahkan.',
    emptyAction,
    toolbarActions,
    pageSizeOptions = [5, 10, 20, 50],
    defaultPageSize = 10,
    serverPagination
  } = props
  const state = useOwnerTableState({
    searchName,
    rows,
    searchValue,
    onSearchValueChange,
    matchesSearch,
    filters,
    sortOptions,
    defaultSortBy,
    defaultSortDir,
    columns,
    defaultPageSize,
    isRefreshing,
    isError,
    onRefresh
  })
  const colSpan =
    pinnedColumnsCount +
    (hasActionsColumn ? 1 : 0) +
    columns.filter((col) => state.visibleCols[col.id] ?? true).length

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <TableToolbar
        searchName={searchName}
        searchValue={state.activeSearch}
        onSearchChange={state.handleSearchChange}
        searchPlaceholder={searchPlaceholder}
        activeFilterCount={state.activeFilterCount}
        onResetFilters={filters.length > 0 ? state.handleResetFilters : undefined}
        filterContent={
          filters.length > 0 ? (
            <TableFilterPopoverBody
              groups={filters}
              selectedMap={state.selectedFilters}
              onToggle={state.handleToggleFilter}
            />
          ) : undefined
        }
        sortOptions={sortOptions.map((item) => ({ value: item.value, label: item.label }))}
        sortValue={state.sortBy}
        sortDirection={state.sortDir}
        onSortChange={state.handleSortChange}
        onSortDirectionChange={state.handleSortDirChange}
        columns={columns.map((col) => ({
          id: col.id,
          label: col.label,
          visible: state.visibleCols[col.id] ?? true
        }))}
        onToggleColumn={state.handleToggleColumn}
        onRefresh={onRefresh ? state.handleRefresh : undefined}
        isRefreshing={isRefreshing}
      >
        {toolbarActions}
      </TableToolbar>
      {renderDataContent({
        hasRows: rows.length > 0,
        isLoading,
        isError,
        onRetry,
        isRefreshing,
        state,
        colSpan,
        renderHeader,
        renderRow,
        getRowId,
        emptyTitle,
        emptyDescription,
        emptyAction,
        pageSizeOptions,
        serverPagination
      })}
    </div>
  )
}
