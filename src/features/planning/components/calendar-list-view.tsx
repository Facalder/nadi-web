'use client'

import type { ReactNode } from 'react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { Badge } from '@/components/ui/badge'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useCursorStack } from '@/hooks/use-table-state'
import { CALENDAR_CATEGORY_LABELS, formatDateId } from '@/shared/format'
import { useCalendarQuery } from '../hooks/use-planning'
import type { CalendarEventItem } from '../types'

const CALENDAR_FILTERS: readonly OwnerTableFilterDef<CalendarEventItem>[] = [
  {
    key: 'eventCategory',
    label: 'Filter Jenis Agenda',
    options: Object.entries(CALENDAR_CATEGORY_LABELS).map(([value, label]) => ({ value, label })),
    matches: (row, selected) => selected.includes(row.eventCategory)
  },
  {
    key: 'source',
    label: 'Filter Sumber',
    options: [
      { value: 'workspace', label: 'Catatan toko' },
      { value: 'national', label: 'Libur dan gajian bawaan' }
    ],
    matches: (row, selected) => selected.includes(row.workspaceId ? 'workspace' : 'national')
  }
]

const CALENDAR_SORTS: readonly OwnerTableSortDef<CalendarEventItem>[] = [
  {
    value: 'eventDate',
    label: 'Tanggal',
    compare: (a, b) => a.eventDate.localeCompare(b.eventDate)
  },
  { value: 'title', label: 'Nama Agenda', compare: (a, b) => a.title.localeCompare(b.title) },
  {
    value: 'impact',
    label: 'Dampak Ramai',
    compare: (a, b) => a.impactWeightBps - b.impactWeightBps
  }
]

const CALENDAR_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'date', label: 'Tanggal' },
  { id: 'category', label: 'Jenis' },
  { id: 'impact', label: 'Dampak Ramai' }
]

const matchesCalendarSearch = (row: CalendarEventItem, q: string) =>
  row.title.toLowerCase().includes(q) ||
  CALENDAR_CATEGORY_LABELS[row.eventCategory].toLowerCase().includes(q)

function CalendarTableRow({
  item,
  visibleCols,
  canManage,
  onDelete
}: {
  item: CalendarEventItem
  visibleCols: Record<string, boolean>
  canManage: boolean
  onDelete: () => void
}) {
  return (
    <TableRow>
      <TableCell className="font-medium text-foreground">{item.title}</TableCell>
      {visibleCols.date && (
        <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
          {item.isRecurringMonthly
            ? `Setiap tanggal ${Number(item.eventDate.slice(8, 10))}`
            : formatDateId(item.eventDate)}
        </TableCell>
      )}
      {visibleCols.category && (
        <TableCell>
          <Badge variant="secondary">{CALENDAR_CATEGORY_LABELS[item.eventCategory]}</Badge>
        </TableCell>
      )}
      {visibleCols.impact && (
        <TableCell className="text-right">
          <TableStatusBadge
            tone={item.impactWeightBps >= 12000 ? 'warn' : 'info'}
            label={`${Math.round(item.impactWeightBps / 100)}%`}
            withDot={false}
          />
        </TableCell>
      )}
      {canManage && (
        <TableCell className="text-right">
          {item.workspaceId && <TableRowActions rowLabel={item.title} onDelete={onDelete} />}
        </TableCell>
      )}
    </TableRow>
  )
}

export function CalendarListView({
  canManage,
  viewToggle,
  onDelete
}: {
  canManage: boolean
  viewToggle: ReactNode
  onDelete: (event: CalendarEventItem) => void
}) {
  const cursor = useCursorStack()
  const query = useCalendarQuery(cursor.currentCursor)
  const items = query.data?.items ?? []

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-title text-foreground">Semua agenda</h2>
        {viewToggle}
      </div>
      <OwnerDataTable
        rows={items}
        getRowId={(item) => item.id}
        searchName="calendar-search"
        searchPlaceholder="Cari nama agenda atau jenis hari…"
        matchesSearch={matchesCalendarSearch}
        filters={CALENDAR_FILTERS}
        sortOptions={CALENDAR_SORTS}
        defaultSortBy="eventDate"
        defaultSortDir="asc"
        columns={CALENDAR_COLUMNS}
        hasActionsColumn={canManage}
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada agenda kalender"
        emptyDescription="Tambahkan acara toko atau acara sekitar lewat Tambah Agenda."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Agenda</TableHead>
            {visibleCols.date && <TableHead>Tanggal</TableHead>}
            {visibleCols.category && <TableHead>Jenis</TableHead>}
            {visibleCols.impact && <TableHead className="text-right">Dampak Ramai</TableHead>}
            {canManage && (
              <TableHead className="w-28 text-right">
                <span className="sr-only">Aksi</span>
              </TableHead>
            )}
          </TableRow>
        )}
        renderRow={(item, visibleCols) => (
          <CalendarTableRow
            item={item}
            visibleCols={visibleCols}
            canManage={canManage}
            onDelete={() => onDelete(item)}
          />
        )}
      />
    </div>
  )
}
