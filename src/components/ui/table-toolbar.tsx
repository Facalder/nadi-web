'use client'

import * as React from 'react'
import { ArrowsClockwiseIcon, MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  ToolbarColumnMenu,
  ToolbarFilterPopover,
  ToolbarSortMenu,
  ToolbarTip,
  type TableColumnOption,
  type TableSortOption
} from '@/components/ui/table-toolbar-menus'

type TableToolbarProps = {
  className?: string
  searchValue: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  searchName?: string
  filterContent?: React.ReactNode
  activeFilterCount?: number
  onResetFilters?: () => void
  sortOptions?: TableSortOption[]
  sortValue?: string
  sortDirection?: 'asc' | 'desc'
  onSortChange?: (value: string) => void
  onSortDirectionChange?: (direction: 'asc' | 'desc') => void
  columns?: TableColumnOption[]
  onToggleColumn?: (id: string) => void
  onRefresh?: () => void
  isRefreshing?: boolean
  refreshLabel?: string
  children?: React.ReactNode
}

function TableToolbar(props: TableToolbarProps) {
  const {
    searchPlaceholder = 'Cari data…',
    searchName = 'table-search',
    activeFilterCount = 0,
    sortDirection = 'asc',
    isRefreshing = false,
    refreshLabel = 'Muat ulang'
  } = props
  const hasControls =
    Boolean(props.filterContent) ||
    Boolean(props.sortOptions && props.sortOptions.length > 0 && props.onSortChange) ||
    Boolean(props.columns && props.columns.length > 0 && props.onToggleColumn) ||
    Boolean(props.onRefresh)

  return (
    <div data-slot="table-toolbar" className={cn('@container min-w-0', props.className)}>
      <div className="flex flex-col gap-2 @3xl:flex-row @3xl:items-center @3xl:justify-between">
        <div className="flex min-w-0 flex-col gap-2 @lg:flex-row @lg:items-center @3xl:flex-1">
          <search className="relative w-full min-w-0 @lg:flex-1 @3xl:max-w-xs">
            <MagnifyingGlassIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              type="search"
              name={searchName}
              autoComplete="off"
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder.replace('…', '')}
              value={props.searchValue}
              onChange={(event) => props.onSearchChange(event.target.value)}
              className={cn(
                'h-9 rounded-lg border-border pl-9 [&::-webkit-search-cancel-button]:hidden',
                props.searchValue.length > 0 ? 'pr-10' : 'pr-3'
              )}
            />
            {props.searchValue.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Hapus kata kunci pencarian"
                onClick={() => props.onSearchChange('')}
                className="absolute top-1/2 right-0.5 size-8 -translate-y-1/2 text-muted-foreground hover:text-foreground focus-visible:ring-inset"
              >
                <XIcon aria-hidden="true" />
              </Button>
            )}
          </search>
          {props.children && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">{props.children}</div>
          )}
        </div>

        {hasControls && (
          <div className="flex flex-wrap items-center gap-2 @3xl:shrink-0">
            {props.filterContent && (
              <ToolbarFilterPopover
                content={props.filterContent}
                activeCount={activeFilterCount}
                onReset={props.onResetFilters}
              />
            )}
            {props.sortOptions && props.sortOptions.length > 0 && props.onSortChange && (
              <ToolbarSortMenu
                options={props.sortOptions}
                value={props.sortValue}
                direction={sortDirection}
                onChange={props.onSortChange}
                onDirectionChange={props.onSortDirectionChange}
              />
            )}
            {props.columns && props.columns.length > 0 && props.onToggleColumn && (
              <ToolbarColumnMenu columns={props.columns} onToggle={props.onToggleColumn} />
            )}
            {props.onRefresh && (
              <ToolbarTip
                label={refreshLabel}
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={isRefreshing}
                    onClick={props.onRefresh}
                    aria-label={refreshLabel}
                    className="ml-auto @3xl:ml-0"
                  >
                    <ArrowsClockwiseIcon
                      weight="duotone"
                      aria-hidden="true"
                      className={cn(
                        'transition-transform duration-300',
                        isRefreshing && 'animate-spin'
                      )}
                    />
                  </Button>
                }
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export { TableToolbar, type TableSortOption, type TableColumnOption, type TableToolbarProps }
