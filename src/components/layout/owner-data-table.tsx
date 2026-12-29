'use client'

import { useMemo, type ReactNode } from 'react'
import { useChangedRowIds } from '@/components/layout/changed-rows'
import {
  buildHeaderSelectionCtx,
  buildRowSelectionCtx,
  OwnerTableEmptyRow,
  ServerBatchControls,
  TableFilterPopoverBody
} from '@/components/layout/owner-table-cells'
import { DataErrorState, DataLoadingState, StaleDataNotice } from '@/components/layout/state-views'
import { TableBatchBar, useTableSelection } from '@/components/layout/table-batch-bar'
import {
  useOwnerTableState,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableServerPagination,
  type OwnerTableSortDef
} from '@/components/layout/use-owner-table-state'
import {
  RowFlashContext,
  Table,
  TableBody,
  TableHeader,
  TablePagination,
  TableRowSelectionContext,
  TableToolbar
} from '@/components/ui/table'

export type {
  OwnerTableColumnDef,
  OwnerTableFilterDef,
  OwnerTableServerPagination,
  OwnerTableSortDef
}

export type OwnerTableSelection = ReturnType<typeof useTableSelection>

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
  renderCompact?: (row: T) => ReactNode
  isLoading?: boolean
  isError?: boolean
  onRetry?: () => void
  isRefreshing?: boolean
  onRefresh?: () => void
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  toolbarActions?: ReactNode
  extraFilterContent?: ReactNode
  extraActiveFilterCount?: number
  onResetExtraFilters?: () => void
  selectable?: boolean
  selection?: OwnerTableSelection
  selectionBar?: ReactNode
  pageSizeOptions?: number[]
  defaultPageSize?: number
  serverPagination?: OwnerTableServerPagination
}

type DataContentProps<T> = Pick<
  OwnerDataTableProps<T>,
  | 'onRetry'
  | 'renderHeader'
  | 'renderRow'
  | 'renderCompact'
  | 'getRowId'
  | 'emptyAction'
  | 'selectionBar'
  | 'serverPagination'
> & {
  hasRows: boolean
  isLoading: boolean
  isError: boolean
  isRefreshing: boolean
  changedIds: ReadonlySet<string>
  state: ReturnType<typeof useOwnerTableState<T>>
  colSpan: number
  emptyTitle: string
  emptyDescription: string
  activeSelection: OwnerTableSelection | null
  hasExtraCriteria: boolean
  onResetAllFilters: () => void
  pageSizeOptions: number[]
}

function OwnerDataContent<T>(props: DataContentProps<T>) {
  const { state, activeSelection, getRowId } = props
  if (props.isLoading) return <DataLoadingState variant="table" rows={6} />
  if (props.isError && !props.hasRows) return <DataErrorState onRetry={props.onRetry} />

  return (
    <>
      {props.isError && <StaleDataNotice onRetry={props.onRetry} />}
      {props.renderCompact && state.pageRows.length > 0 && (
        <div className="flex flex-col gap-2 sm:hidden">
          {state.pageRows.map((row) => (
            <div key={getRowId(row)}>{props.renderCompact!(row)}</div>
          ))}
        </div>
      )}
      <div
        className={props.renderCompact ? 'relative hidden min-w-0 sm:block' : 'relative min-w-0'}
      >
        <Table>
          <TableHeader>
            <TableRowSelectionContext.Provider value={buildHeaderSelectionCtx(activeSelection)}>
              {props.renderHeader(state.visibleCols)}
            </TableRowSelectionContext.Provider>
          </TableHeader>
          <TableBody isRefreshing={props.isRefreshing} animateRows>
            {state.pageRows.length === 0 ? (
              <OwnerTableEmptyRow
                colSpan={props.colSpan}
                hasActiveCriteria={state.hasActiveCriteria || props.hasExtraCriteria}
                emptyTitle={props.emptyTitle}
                emptyDescription={props.emptyDescription}
                emptyAction={props.emptyAction}
                onResetAll={() => {
                  state.handleSearchChange('')
                  props.onResetAllFilters()
                }}
              />
            ) : (
              state.pageRows.map((row) => {
                const rowId = getRowId(row)
                return (
                  <RowFlashContext.Provider key={rowId} value={props.changedIds.has(rowId)}>
                    <TableRowSelectionContext.Provider
                      value={buildRowSelectionCtx(activeSelection, rowId)}
                    >
                      {props.renderRow(row, state.visibleCols)}
                    </TableRowSelectionContext.Provider>
                  </RowFlashContext.Provider>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>
      {props.selectionBar ??
        (activeSelection && (
          <TableBatchBar
            selectedCount={activeSelection.selectedCount}
            onClear={activeSelection.clear}
          />
        ))}
      <TablePagination
        page={state.currentPage}
        pageSize={state.pageSize}
        totalItems={state.filtered.length}
        pageSizeOptions={props.pageSizeOptions}
        onPageChange={state.handlePageChange}
        onPageSizeChange={state.handlePageSizeChange}
      />
      {props.serverPagination && (
        <ServerBatchControls
          serverPagination={props.serverPagination}
          loadedCount={state.filtered.length}
        />
      )}
    </>
  )
}

export function OwnerDataTable<T>(props: OwnerDataTableProps<T>) {
  const filters = props.filters ?? []
  const selectable = props.selectable ?? true
  const isRefreshing = props.isRefreshing ?? false
  const isError = props.isError ?? false
  const state = useOwnerTableState({
    searchName: props.searchName,
    rows: props.rows,
    searchValue: props.searchValue,
    onSearchValueChange: props.onSearchValueChange,
    matchesSearch: props.matchesSearch,
    filters,
    sortOptions: props.sortOptions,
    defaultSortBy: props.defaultSortBy,
    defaultSortDir: props.defaultSortDir ?? 'desc',
    columns: props.columns,
    defaultPageSize: props.defaultPageSize ?? 10,
    isRefreshing,
    isError,
    onRefresh: props.onRefresh
  })
  const pageRowIds = useMemo(
    () => state.pageRows.map(props.getRowId),
    [state.pageRows, props.getRowId]
  )
  const internalSelection = useTableSelection(pageRowIds)
  const activeSelection = selectable ? (props.selection ?? internalSelection) : null
  const changedIds = useChangedRowIds(props.rows, props.getRowId)
  const colSpan =
    (props.pinnedColumnsCount ?? 1) +
    (activeSelection ? 1 : 0) +
    (props.hasActionsColumn ? 1 : 0) +
    props.columns.filter((col) => state.visibleCols[col.id] ?? true).length

  const extraFilterCount = props.extraActiveFilterCount ?? 0
  const totalActiveFilterCount = state.activeFilterCount + extraFilterCount
  const hasFilterPopover = filters.length > 0 || Boolean(props.extraFilterContent)
  const handleResetAllFilters = () => {
    state.handleResetFilters()
    props.onResetExtraFilters?.()
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <TableToolbar
        searchName={props.searchName}
        searchValue={state.activeSearch}
        onSearchChange={state.handleSearchChange}
        searchPlaceholder={props.searchPlaceholder}
        activeFilterCount={totalActiveFilterCount}
        onResetFilters={hasFilterPopover ? handleResetAllFilters : undefined}
        filterContent={
          hasFilterPopover ? (
            <div className="flex flex-col gap-3">
              {filters.length > 0 && (
                <TableFilterPopoverBody
                  groups={filters}
                  selectedMap={state.selectedFilters}
                  onToggle={state.handleToggleFilter}
                />
              )}
              {props.extraFilterContent && (
                <div
                  className={filters.length > 0 ? 'border-t border-border/60 pt-2.5' : undefined}
                >
                  {props.extraFilterContent}
                </div>
              )}
            </div>
          ) : undefined
        }
        sortOptions={props.sortOptions.map((item) => ({ value: item.value, label: item.label }))}
        sortValue={state.sortBy}
        sortDirection={state.sortDir}
        onSortChange={state.handleSortChange}
        onSortDirectionChange={state.handleSortDirChange}
        columns={props.columns.map((col) => ({
          id: col.id,
          label: col.label,
          visible: state.visibleCols[col.id] ?? true
        }))}
        onToggleColumn={state.handleToggleColumn}
        onRefresh={props.onRefresh ? state.handleRefresh : undefined}
        isRefreshing={state.isManualRefreshing}
      >
        {props.toolbarActions}
      </TableToolbar>
      <OwnerDataContent
        hasRows={props.rows.length > 0}
        isLoading={props.isLoading ?? false}
        isError={isError}
        onRetry={props.onRetry}
        isRefreshing={state.isManualRefreshing}
        changedIds={changedIds}
        state={state}
        colSpan={colSpan}
        renderHeader={props.renderHeader}
        renderRow={props.renderRow}
        renderCompact={props.renderCompact}
        getRowId={props.getRowId}
        emptyTitle={props.emptyTitle ?? 'Belum ada data'}
        emptyDescription={props.emptyDescription ?? 'Data akan muncul di sini setelah ditambahkan.'}
        emptyAction={props.emptyAction}
        activeSelection={activeSelection}
        hasExtraCriteria={extraFilterCount > 0}
        onResetAllFilters={handleResetAllFilters}
        selectionBar={props.selectionBar}
        pageSizeOptions={props.pageSizeOptions ?? [5, 10, 20, 50]}
        serverPagination={props.serverPagination}
      />
    </div>
  )
}
