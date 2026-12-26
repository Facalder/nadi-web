'use client'

import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { cn } from 'cn'

import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'

type TablePaginationProps = {
  page: number
  pageSize: number
  totalItems: number
  pageSizeOptions?: number[]
  onPageChange: (page: number) => void
  onPageSizeChange: (pageSize: number) => void
  className?: string
}

function getVisiblePages(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }
  const pages: Array<number | 'ellipsis'> = [1]
  if (currentPage > 3) {
    pages.push('ellipsis')
  }
  const start = Math.max(2, currentPage - 1)
  const end = Math.min(totalPages - 1, currentPage + 1)
  for (let page = start; page <= end; page++) {
    pages.push(page)
  }
  if (currentPage < totalPages - 2) {
    pages.push('ellipsis')
  }
  pages.push(totalPages)
  return pages
}

function PageNumberGroup({
  safePage,
  totalPages,
  onPageChange
}: {
  safePage: number
  totalPages: number
  onPageChange: (page: number) => void
}) {
  const pages = getVisiblePages(safePage, totalPages)
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Halaman sebelumnya"
        disabled={safePage <= 1}
        onClick={() => onPageChange(safePage - 1)}
      >
        <CaretLeftIcon aria-hidden="true" />
      </Button>
      {pages.map((entry, index) =>
        entry === 'ellipsis' ? (
          <span
            key={`ellipsis-${index}`}
            aria-hidden="true"
            className="flex size-8 items-center justify-center text-sm text-muted-foreground"
          >
            …
          </span>
        ) : (
          <Button
            key={entry}
            type="button"
            variant={entry === safePage ? 'outline' : 'ghost'}
            size="icon-sm"
            aria-current={entry === safePage ? 'page' : undefined}
            aria-label={`Halaman ${entry}`}
            onClick={() => onPageChange(entry)}
            className={cn('type-numeric', entry === safePage && 'font-semibold text-foreground')}
          >
            {entry}
          </Button>
        )
      )}
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Halaman berikutnya"
        disabled={safePage >= totalPages}
        onClick={() => onPageChange(safePage + 1)}
      >
        <CaretRightIcon aria-hidden="true" />
      </Button>
    </div>
  )
}

function TablePagination({
  page,
  pageSize,
  totalItems,
  pageSizeOptions = [10, 20, 50, 100],
  onPageChange,
  onPageSizeChange,
  className
}: TablePaginationProps) {
  const sortedOptions = [...pageSizeOptions].sort((a, b) => a - b)
  const isOptionDisabled = (index: number) => index > 0 && sortedOptions[index - 1] >= totalItems
  const enabledOptions = sortedOptions.filter((_, index) => !isOptionDisabled(index))
  const effectivePageSize = enabledOptions.includes(pageSize)
    ? pageSize
    : (enabledOptions[enabledOptions.length - 1] ?? pageSize)
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)

  return (
    <nav
      aria-label="Navigasi halaman tabel"
      data-slot="table-pagination"
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <PageNumberGroup safePage={safePage} totalPages={totalPages} onPageChange={onPageChange} />

      <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <div className="flex items-center gap-2">
          <span>Baris per halaman</span>
          <Select
            value={String(effectivePageSize)}
            onValueChange={(next) => {
              if (next) onPageSizeChange(Number(next))
            }}
          >
            <SelectTrigger
              size="sm"
              aria-label="Jumlah baris per halaman"
              className="h-9 min-w-16 rounded-lg border-border px-2.5"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false}>
              <SelectGroup>
                {sortedOptions.map((option, index) => (
                  <SelectItem
                    key={option}
                    value={String(option)}
                    disabled={isOptionDisabled(index)}
                  >
                    {option}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <span className="type-numeric whitespace-nowrap">{totalItems} data</span>

        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
            className="min-h-9 gap-1"
          >
            <CaretLeftIcon aria-hidden="true" />
            <span>Sebelumnya</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
            className="min-h-9 gap-1"
          >
            <span>Berikutnya</span>
            <CaretRightIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </nav>
  )
}

type TableCursorPaginationProps = {
  itemCount: number
  hasPrevious: boolean
  hasMore: boolean
  isLoading?: boolean
  onPrevious: () => void
  onNext: () => void
  className?: string
}

function TableCursorPagination({
  itemCount,
  hasPrevious,
  hasMore,
  isLoading = false,
  onPrevious,
  onNext,
  className
}: TableCursorPaginationProps) {
  return (
    <nav
      aria-label="Navigasi halaman tabel"
      data-slot="table-cursor-pagination"
      className={cn(
        'flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between',
        className
      )}
    >
      <span className="type-numeric text-sm text-muted-foreground">
        Menampilkan {itemCount} data
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasPrevious || isLoading}
          onClick={onPrevious}
          className="min-h-9 gap-1"
        >
          <CaretLeftIcon aria-hidden="true" />
          <span>Sebelumnya</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasMore || isLoading}
          onClick={onNext}
          className="min-h-9 gap-1"
        >
          <span>Berikutnya</span>
          <CaretRightIcon aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}

export {
  TablePagination,
  TableCursorPagination,
  type TablePaginationProps,
  type TableCursorPaginationProps
}
