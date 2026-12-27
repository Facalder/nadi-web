'use client'

import * as React from 'react'
import { cn } from 'cn'

const RowFlashContext = React.createContext(false)

const TableRowSelectionContext = React.createContext<{
  leadingCell: React.ReactNode
  selected?: boolean
} | null>(null)

function Table({ className, ...props }: React.ComponentProps<'table'>) {
  return (
    <div
      tabIndex={0}
      data-slot="table-container"
      className="relative w-full min-w-0 overflow-x-auto rounded-xl border border-border bg-popover inset-shadow-ui-surface outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <table
        data-slot="table"
        className={cn('w-full border-separate border-spacing-0 caption-bottom text-sm', className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot="table-header"
      className={cn('bg-[var(--surface-footer)] [&_th]:border-b [&_th]:border-border', className)}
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
        'transition-opacity duration-220 ease-[var(--ease-fluid)] data-[refreshing=true]:opacity-55 data-[refreshing=true]:delay-300 [&_td]:border-b [&_td]:border-border [&_tr:last-child_td]:border-b-0',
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
        'bg-[var(--surface-footer)] font-medium inset-shadow-ui-surface [&_td]:border-t [&_td]:border-border [&_th]:border-t [&_th]:border-border',
        className
      )}
      {...props}
    />
  )
}

const ROW_CLICK_IGNORE_SELECTOR =
  'button, a, input, select, textarea, label, summary, [role="checkbox"], [role="button"], [role="menuitem"], [role="switch"], [role="link"], [data-slot="table-row-actions"], [data-slot="checkbox"], [data-row-click-ignore]'

function isRowClickIgnored(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target.closest(ROW_CLICK_IGNORE_SELECTOR)) return true
  const selection = typeof window !== 'undefined' ? window.getSelection()?.toString().trim() : ''
  return Boolean(selection)
}

function TableRow({
  className,
  children,
  onRowClick,
  onClick,
  onKeyDown,
  tabIndex,
  ...props
}: React.ComponentProps<'tr'> & {
  onRowClick?: () => void
}) {
  const flash = React.useContext(RowFlashContext)
  const rowSelection = React.useContext(TableRowSelectionContext)
  const isClickable = Boolean(onRowClick)

  function handleClick(event: React.MouseEvent<HTMLTableRowElement>) {
    onClick?.(event)
    if (event.defaultPrevented || !onRowClick) return
    if (isRowClickIgnored(event.target)) return
    onRowClick()
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTableRowElement>) {
    onKeyDown?.(event)
    if (event.defaultPrevented || !onRowClick) return
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onRowClick()
    }
  }

  return (
    <tr
      data-flash={flash ? 'true' : undefined}
      data-selected={rowSelection?.selected ? 'true' : undefined}
      data-clickable={isClickable ? 'true' : undefined}
      data-slot="table-row"
      tabIndex={tabIndex ?? (isClickable ? 0 : undefined)}
      onClick={onClick || onRowClick ? handleClick : undefined}
      onKeyDown={onKeyDown || onRowClick ? handleKeyDown : undefined}
      className={cn(
        'transition-colors duration-150 data-[clickable=true]:cursor-pointer data-[clickable=true]:focus-visible:outline-2 data-[clickable=true]:focus-visible:-outline-offset-2 data-[clickable=true]:focus-visible:outline-ring data-[selected=true]:bg-primary/[0.05]',
        className
      )}
      {...props}
    >
      {rowSelection?.leadingCell}
      {children}
    </tr>
  )
}

function TableHead({
  className,
  resizable = false,
  minWidth = 80,
  scope = 'col',
  children,
  ...props
}: React.ComponentProps<'th'> & {
  resizable?: boolean
  minWidth?: number
}) {
  const thRef = React.useRef<HTMLTableCellElement | null>(null)
  const dragRef = React.useRef<{ startX: number; startWidth: number } | null>(null)

  function handleResizeDown(e: React.PointerEvent<HTMLSpanElement>) {
    if (!thRef.current) return
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    e.currentTarget.dataset.resizing = 'true'
    dragRef.current = {
      startX: e.clientX,
      startWidth: thRef.current.getBoundingClientRect().width
    }
  }

  function handleResizeMove(e: React.PointerEvent<HTMLSpanElement>) {
    if (!dragRef.current || !thRef.current) return
    const nextWidth = Math.max(
      minWidth,
      Math.round(dragRef.current.startWidth + (e.clientX - dragRef.current.startX))
    )
    thRef.current.style.width = `${nextWidth}px`
    thRef.current.style.minWidth = `${nextWidth}px`
  }

  function handleResizeEnd(e: React.PointerEvent<HTMLSpanElement>) {
    dragRef.current = null
    delete e.currentTarget.dataset.resizing
  }

  function handleResizeReset() {
    if (!thRef.current) return
    thRef.current.style.width = ''
    thRef.current.style.minWidth = ''
  }

  return (
    <th
      ref={thRef}
      scope={scope}
      data-slot="table-head"
      className={cn(
        'group/th relative h-10 px-3.5 text-left align-middle text-[0.8125rem] font-medium tracking-[0.01em] whitespace-nowrap text-muted-foreground select-none [&:has([role=checkbox])]:w-11 [&:has([role=checkbox])]:px-0 [&:has([role=checkbox])]:text-center',
        className
      )}
      {...props}
    >
      {children}
      {resizable && (
        <span
          role="separator"
          aria-orientation="vertical"
          aria-label="Ubah lebar kolom"
          onPointerDown={handleResizeDown}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeEnd}
          onPointerCancel={handleResizeEnd}
          onDoubleClick={handleResizeReset}
          className="group/handle absolute top-1.5 -right-1.5 bottom-1.5 z-10 flex w-3 cursor-col-resize touch-none items-center justify-center select-none group-last/th:hidden"
        >
          <span
            aria-hidden="true"
            className="h-4 w-px rounded-full bg-border opacity-0 transition-[opacity,background-color,width,height] duration-150 group-hover/th:bg-foreground/30 group-hover/th:opacity-100 group-hover/handle:h-5 group-hover/handle:w-0.5 group-hover/handle:bg-primary group-hover/handle:opacity-100 group-data-[resizing=true]/handle:h-6 group-data-[resizing=true]/handle:w-0.5 group-data-[resizing=true]/handle:bg-primary group-data-[resizing=true]/handle:opacity-100"
          />
        </span>
      )}
    </th>
  )
}

function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        'px-3.5 py-2.5 align-middle text-sm whitespace-nowrap text-foreground [&:has([role=checkbox])]:w-11 [&:has([role=checkbox])]:px-0 [&:has([role=checkbox])]:text-center',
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

export {
  RowFlashContext,
  TableRowSelectionContext,
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption
}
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
export {
  TablePagination,
  TableCursorPagination,
  type TablePaginationProps,
  type TableCursorPaginationProps
} from '@/components/ui/table-pagination'
