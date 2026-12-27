'use client'

import { Card } from '@/components/ui/card'
import type { ReactNode } from 'react'
import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import type {
  OwnerTableFilterGroupSpec,
  OwnerTableServerPagination
} from '@/components/layout/use-owner-table-state'
import { TableSelectCheckbox, type useTableSelection } from '@/components/layout/table-batch-bar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { cn } from 'cn'

export type TableStatusTone = 'active' | 'info' | 'warn' | 'danger' | 'muted'

const TONE_BADGE_CLASS: Record<TableStatusTone, string> = {
  active:
    'border-emerald-500/20 bg-emerald-500/[0.08] text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/15 dark:text-emerald-300',
  info: 'border-primary/20 bg-primary/[0.06] text-primary dark:border-primary/30 dark:bg-primary/15 dark:text-[#7daeff]',
  warn: 'border-amber-500/25 bg-amber-500/[0.08] text-amber-700 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-300',
  danger:
    'border-destructive/25 bg-destructive/[0.08] text-destructive dark:border-destructive/35 dark:bg-destructive/15 dark:text-red-300',
  muted: 'border-border bg-muted/50 text-muted-foreground'
}

const TONE_DOT_CLASS: Record<TableStatusTone, string> = {
  active: 'bg-emerald-500',
  info: 'bg-primary',
  warn: 'bg-amber-500',
  danger: 'bg-destructive',
  muted: 'bg-muted-foreground/60'
}

export function TableCodeChip({ children, className }: { children: string; className?: string }) {
  return (
    <code
      className={cn(
        'type-mono rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-xs text-foreground inset-shadow-btn-surface',
        className
      )}
    >
      {children}
    </code>
  )
}

export function TableStatusBadge({
  tone,
  label,
  withDot = true,
  className
}: {
  tone: TableStatusTone
  label: string
  withDot?: boolean
  className?: string
}) {
  return (
    <Badge variant="outline" className={cn(TONE_BADGE_CLASS[tone], className)}>
      {withDot && (
        <span aria-hidden="true" className={cn('size-1.5 rounded-full', TONE_DOT_CLASS[tone])} />
      )}
      <span>{label}</span>
    </Badge>
  )
}

export function TableFilterPopoverBody({
  groups,
  selectedMap,
  onToggle
}: {
  groups: readonly OwnerTableFilterGroupSpec[]
  selectedMap: Record<string, string[]>
  onToggle: (key: string, value: string) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {groups.map((group, index) => {
        const selected = selectedMap[group.key] ?? []
        return (
          <div
            key={group.key}
            className={cn('flex flex-col gap-1.5', index > 0 && 'border-t border-border/60 pt-2.5')}
          >
            <span className="text-xs font-medium text-muted-foreground">{group.label}</span>
            {group.options.map((option) => (
              <Label key={option.value} className="cursor-pointer py-0.5 text-sm font-normal">
                <Checkbox
                  checked={selected.includes(option.value)}
                  onCheckedChange={() => onToggle(group.key, option.value)}
                />
                <span>{option.label}</span>
              </Label>
            ))}
          </div>
        )
      })}
    </div>
  )
}

export function ServerBatchControls({
  serverPagination,
  loadedCount
}: {
  serverPagination: OwnerTableServerPagination
  loadedCount?: number
}) {
  if (!serverPagination.hasPrevious && !serverPagination.hasMore) return null
  return (
    <Card className="flex flex-row flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-xs text-muted-foreground">
      <span>
        {loadedCount !== undefined && serverPagination.hasMore
          ? `${loadedCount} data dimuat, masih ada lagi. Urut dan filter berlaku pada data yang dimuat.`
          : 'Masih ada data lain di luar daftar yang tampil saat ini.'}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          disabled={!serverPagination.hasPrevious || serverPagination.isLoading}
          onClick={serverPagination.onPrevious}
          className="gap-1"
        >
          <CaretLeftIcon aria-hidden="true" />
          <span>Data sebelumnya</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!serverPagination.hasMore || serverPagination.isLoading}
          onClick={serverPagination.onNext}
          className="gap-1"
        >
          <span>Data lainnya</span>
          <CaretRightIcon aria-hidden="true" />
        </Button>
      </div>
    </Card>
  )
}

export function buildHeaderSelectionCtx(sel: ReturnType<typeof useTableSelection> | null) {
  if (!sel) return null
  return {
    leadingCell: (
      <TableHead resizable={false}>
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

export function buildRowSelectionCtx(
  sel: ReturnType<typeof useTableSelection> | null,
  rowId: string
) {
  if (!sel) return null
  const selected = sel.isSelected(rowId)
  return {
    selected,
    leadingCell: (
      <TableCell data-row-click-ignore="">
        <TableSelectCheckbox
          checked={selected}
          ariaLabel="Pilih baris ini"
          onToggle={(shiftKey) => sel.toggleRow(rowId, shiftKey)}
        />
      </TableCell>
    )
  }
}

export function OwnerTableEmptyRow({
  colSpan,
  hasActiveCriteria,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onResetAll
}: {
  colSpan: number
  hasActiveCriteria: boolean
  emptyTitle: string
  emptyDescription: string
  emptyAction?: ReactNode
  onResetAll: () => void
}) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} className="py-10 text-center">
        <div className="mx-auto flex max-w-md flex-col items-center gap-2">
          <p className="font-medium text-foreground">
            {hasActiveCriteria
              ? 'Tidak ada data yang sesuai dengan pencarian atau filter.'
              : emptyTitle}
          </p>
          <p className="text-sm text-muted-foreground">
            {hasActiveCriteria
              ? 'Coba ubah kata kunci atau reset filter untuk melihat semua data.'
              : emptyDescription}
          </p>
          {hasActiveCriteria ? (
            <Button type="button" variant="outline" onClick={onResetAll} className="mt-1">
              Reset Pencarian & Filter
            </Button>
          ) : (
            emptyAction && <div className="mt-1">{emptyAction}</div>
          )}
        </div>
      </TableCell>
    </TableRow>
  )
}
