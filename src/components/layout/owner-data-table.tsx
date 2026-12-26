'use client'

import { useMemo, type ReactNode } from 'react'
import { useChangedRowIds } from '@/components/layout/changed-rows'
import {
  OwnerTableEmptyRow,
  ServerBatchControls,
  TableFilterPopoverBody
} from '@/components/layout/owner-table-cells'
import { DataErrorState, DataLoadingState, StaleDataNotice } from '@/components/layout/state-views'
import {
  TableBatchBar,
  TableSelectCheckbox,
  useTableSelection
} from '@/components/layout/table-batch-bar'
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
  TableCell,
  TableHead,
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
  isLoading?: boolean
  isError?: boolean
  onRetry?: () => void
  isRefreshing?: boolean
  onRefresh?: () => void
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  toolbarActions?: ReactNode
  selectable?: boolean
  selection?: OwnerTableSelection
  selectionBar?: ReactNode
  pageSizeOptions?: number[]
  defaultPageSize?: number
  serverPagination?: OwnerTableServerPagination
}

function buildHeaderSelectionCtx(sel: OwnerTableSelection | null) {
  if (!sel) return null
  return {
    leadingCell: (
      <TableHead resizable={false} className="w-10">
        <TableSelectCheckbox
          checked={sel.allSelected}
          indeterminate={sel.someSelected}
          ariaLabel="Pilih semua baris di halaman ini"
          onToggle={sel.toggleAll}
        />
      </TableHead>
    )
  }
}

function buildRowSelectionCtx(sel: OwnerTableSelection | null, rowId: string) {
  if (!sel) return null
  const selected = sel.isSelected(rowId)
  return {
    selected,
    leadingCell: (
      <TableCell className="w-10">
        <TableSelectCheckbox
          checked={selected}
          ariaLabel="Pilih baris ini"
          onToggle={(shiftKey) => sel.toggleRow(rowId, shiftKey)}
        />
      </TableCell>
    )
  }
}

type DataContentProps<T> = Pick<
  OwnerDataTableProps<T>,
  | 'onRetry'
  | 'renderHeader'
  | 'renderRow'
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
  pageSizeOptions: number[]
}

function OwnerDataContent<T>(props: DataContentProps<T>) {
  const { state, activeSelection, getRowId } = props
  if (props.isLoading) return <DataLoadingState variant="table" rows={6} />
  if (props.isError && !props.hasRows) return <DataErrorState onRetry={props.onRetry} />

  return (
    <>
      {props.isError && <StaleDataNotice onRetry={props.onRetry} />}
      <div className="relative min-w-0">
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
                hasActiveCriteria={state.hasActiveCriteria}
                emptyTitle={props.emptyTitle}
                emptyDescription={props.emptyDescription}
                emptyAction={props.emptyAction}
                onResetAll={() => {
                  state.handleSearchChange('')
                  state.handleResetFilters()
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
      {props.serverPagination && <ServerBatchControls serverPagination={props.serverPagination} />}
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

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <TableToolbar
        searchName={props.searchName}
        searchValue={state.activeSearch}
        onSearchChange={state.handleSearchChange}
        searchPlaceholder={props.searchPlaceholder}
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
        isRefreshing={isRefreshing}
      >
        {props.toolbarActions}
      </TableToolbar>
      <OwnerDataContent
        hasRows={props.rows.length > 0}
        isLoading={props.isLoading ?? false}
        isError={isError}
        onRetry={props.onRetry}
        isRefreshing={isRefreshing}
        changedIds={changedIds}
        state={state}
        colSpan={colSpan}
        renderHeader={props.renderHeader}
        renderRow={props.renderRow}
        getRowId={props.getRowId}
        emptyTitle={props.emptyTitle ?? 'Belum ada data'}
        emptyDescription={props.emptyDescription ?? 'Data akan muncul di sini setelah ditambahkan.'}
        emptyAction={props.emptyAction}
        activeSelection={activeSelection}
        selectionBar={props.selectionBar}
        pageSizeOptions={props.pageSizeOptions ?? [5, 10, 20, 50]}
        serverPagination={props.serverPagination}
      />
    </div>
  )
}
