'use client'

import * as React from 'react'
import { cn } from 'cn'

function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto rounded-xl border border-border bg-popover"
    >
      <table
        data-slot="table"
        className={cn('w-full caption-bottom text-sm', className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('[&_tr]:border-b [&_tr]:border-border', className)}
      {...props}
    />
  )
}

function TableBody({
  className,
  isRefreshing = false,
  animateRows = false,
  ...props
}: React.ComponentProps<'tbody'> & {
  isRefreshing?: boolean
  animateRows?: boolean
}) {
  return (
    <tbody
      data-slot="table-body"
      data-refreshing={isRefreshing ? 'true' : undefined}
      data-animate={animateRows ? 'true' : undefined}
      className={cn(
        'transition-opacity duration-200 ease-[var(--ease-fluid)] data-[refreshing=true]:opacity-55 [&_tr:last-child]:border-0',
        className
      )}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        'border-t border-border bg-[var(--surface-footer)] font-medium [&>tr]:last:border-b-0',
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        'border-b border-border transition-colors duration-150 hover:bg-black/[0.02] has-aria-expanded:bg-black/[0.03] data-[selected=true]:bg-primary/[0.05] dark:hover:bg-white/[0.035] dark:has-aria-expanded:bg-white/[0.05]',
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        'h-10 px-3.5 text-left align-middle text-sm font-medium whitespace-nowrap text-foreground [&:has([role=checkbox])]:pr-0',
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'px-3.5 py-2.5 align-middle text-sm whitespace-nowrap [&:has([role=checkbox])]:pr-0',
        className
      )}
      {...props}
    />
  )
}

function TableCaption({ className, ...props }: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot="table-caption"
      className={cn('px-3.5 pt-2 pb-3 text-left text-sm text-muted-foreground', className)}
      {...props}
    />
  )
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption }
export {
  TableToolbar,
  type TableSortOption,
  type TableColumnOption,
  type TableToolbarProps
} from '@/components/ui/table-toolbar'
export {
  TableRowActions,
  type TableRowActionMenuItem,
  type TableRowActionsProps
} from '@/components/ui/table-row-actions'
export { TablePagination, type TablePaginationProps } from '@/components/ui/table-pagination'
