'use client'

import * as React from 'react'
import {
  ArrowsClockwiseIcon,
  ArrowsDownUpIcon,
  ColumnsIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  XIcon
} from '@phosphor-icons/react'
import { cn } from 'cn'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

type TableSortOption = {
  value: string
  label: string
}

type TableColumnOption = {
  id: string
  label: string
  visible: boolean
}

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

const TOOLBAR_CONTROL_CLASS = 'h-9 gap-1.5 rounded-lg px-3'

function ToolbarSortMenu({
  options,
  value,
  direction,
  onChange,
  onDirectionChange
}: {
  options: TableSortOption[]
  value?: string
  direction: 'asc' | 'desc'
  onChange: (value: string) => void
  onDirectionChange?: (direction: 'asc' | 'desc') => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button type="button" variant="outline" className={TOOLBAR_CONTROL_CLASS} />}
      >
        <ArrowsDownUpIcon aria-hidden="true" />
        <span>Urutkan</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Urutkan berdasarkan</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(String(next))}>
            {options.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {onDirectionChange && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Arah</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={direction}
                onValueChange={(next) => onDirectionChange(next === 'desc' ? 'desc' : 'asc')}
              >
                <DropdownMenuRadioItem value="asc">Menaik (A–Z)</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="desc">Menurun (Z–A)</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ToolbarColumnMenu({
  columns,
  onToggle
}: {
  columns: TableColumnOption[]
  onToggle: (id: string) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button type="button" variant="outline" className={TOOLBAR_CONTROL_CLASS} />}
      >
        <ColumnsIcon aria-hidden="true" />
        <span>Kolom</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Tampilkan kolom</DropdownMenuLabel>
          {columns.map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.visible}
              onCheckedChange={() => onToggle(column.id)}
            >
              {column.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ToolbarFilterPopover({
  content,
  activeCount,
  onReset
}: {
  content: React.ReactNode
  activeCount: number
  onReset?: () => void
}) {
  const filterBtnClass = cn(
    TOOLBAR_CONTROL_CLASS,
    activeCount > 0 && 'border-primary/40 bg-primary/[0.06] text-primary hover:bg-primary/10'
  )
  return (
    <Popover>
      <PopoverTrigger
        render={<Button type="button" variant="outline" className={filterBtnClass} />}
      >
        <FunnelIcon aria-hidden="true" />
        <span>Filter</span>
        {activeCount > 0 && (
          <Badge variant="secondary" className="h-5 min-w-5 px-1.5 text-xs">
            {activeCount}
          </Badge>
        )}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-60">
        {content}
        {activeCount > 0 && onReset && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            className="w-full justify-center"
          >
            Reset Filter
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}

function TableToolbar({
  className,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Cari data…',
  searchName = 'table-search',
  filterContent,
  activeFilterCount = 0,
  onResetFilters,
  sortOptions,
  sortValue,
  sortDirection = 'asc',
  onSortChange,
  onSortDirectionChange,
  columns,
  onToggleColumn,
  onRefresh,
  isRefreshing = false,
  refreshLabel = 'Muat ulang',
  children
}: TableToolbarProps) {
  return (
    <div data-slot="table-toolbar" className={cn('flex flex-wrap items-center gap-2', className)}>
      <search className="relative w-full min-w-52 sm:w-72">
        <MagnifyingGlassIcon
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          type="search"
          name={searchName}
          autoComplete="off"
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder.replace('…', '')}
          value={searchValue}
          onChange={(event) => onSearchChange(event.target.value)}
          className={cn(
            'h-9 rounded-lg border-border pl-9 shadow-[0_1px_2px_rgb(0_0_0/0.03)] dark:shadow-none [&::-webkit-search-cancel-button]:hidden',
            searchValue.length > 0 ? 'pr-8' : 'pr-3'
          )}
        />
        {searchValue.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Hapus kata kunci pencarian"
            onClick={() => onSearchChange('')}
            className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <XIcon aria-hidden="true" />
          </Button>
        )}
      </search>

      {filterContent && (
        <ToolbarFilterPopover
          content={filterContent}
          activeCount={activeFilterCount}
          onReset={onResetFilters}
        />
      )}

      {sortOptions && sortOptions.length > 0 && onSortChange && (
        <ToolbarSortMenu
          options={sortOptions}
          value={sortValue}
          direction={sortDirection}
          onChange={onSortChange}
          onDirectionChange={onSortDirectionChange}
        />
      )}

      {columns && columns.length > 0 && onToggleColumn && (
        <ToolbarColumnMenu columns={columns} onToggle={onToggleColumn} />
      )}

      {(onRefresh || children) && (
        <div className="flex items-center gap-2 sm:ml-auto">
          {children}
          {onRefresh && (
            <Button
              type="button"
              variant="outline"
              disabled={isRefreshing}
              onClick={onRefresh}
              className={TOOLBAR_CONTROL_CLASS}
            >
              <ArrowsClockwiseIcon
                aria-hidden="true"
                className={cn('transition-transform duration-300', isRefreshing && 'animate-spin')}
              />
              <span>{refreshLabel}</span>
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export { TableToolbar, type TableSortOption, type TableColumnOption, type TableToolbarProps }
