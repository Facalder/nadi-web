'use client'

import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { PageHeader } from '@/components/layout/page-header'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { useCursorStack, useUrlParamState } from '@/hooks/use-table-state'
import { AUDIT_EVENT_CATEGORIES, type AuditEventCategory } from '@/shared/enums'
import { AUDIT_CATEGORY_LABELS, formatDateTimeId } from '@/shared/format'
import { formatAuditAction } from '@/shared/audit-labels'
import { useAdminAuditQuery } from '../hooks/use-admin-people'
import type { AdminAuditDto } from '../types'
import { AdminGate } from './admin-gate'

type CategoryFilter = 'all' | AuditEventCategory
const CATEGORY_FILTERS: readonly CategoryFilter[] = ['all', ...AUDIT_EVENT_CATEGORIES]
const FAILED_STATUSES = new Set(['failed', 'error', 'denied'])

const categoryLabel = (value: CategoryFilter) =>
  value === 'all' ? 'Semua kategori' : AUDIT_CATEGORY_LABELS[value]
const actorOf = (row: AdminAuditDto) =>
  row.actorName ?? (row.actorRole === 'super_admin' ? 'Admin' : 'Sistem')
const placeOf = (row: AdminAuditDto) => row.workspaceName ?? 'Platform'

const SORTS: readonly OwnerTableSortDef<AdminAuditDto>[] = [
  {
    value: 'occurredAt',
    label: 'Waktu',
    compare: (a, b) => a.occurredAt.localeCompare(b.occurredAt)
  },
  { value: 'store', label: 'Toko', compare: (a, b) => placeOf(a).localeCompare(placeOf(b)) },
  { value: 'actor', label: 'Pelaku', compare: (a, b) => actorOf(a).localeCompare(actorOf(b)) }
]

const COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'store', label: 'Toko' },
  { id: 'actor', label: 'Pelaku' },
  { id: 'category', label: 'Kategori' }
]

const matchesAudit = (row: AdminAuditDto, query: string) =>
  [formatAuditAction(row.action), placeOf(row), actorOf(row)].some((text) =>
    text.toLowerCase().includes(query)
  )

function AuditRow({
  row,
  visibleCols
}: {
  row: AdminAuditDto
  visibleCols: Record<string, boolean>
}) {
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
        {formatDateTimeId(row.occurredAt)}
      </TableCell>
      <TableCell className="font-medium text-foreground">
        {formatAuditAction(row.action)}
        {FAILED_STATUSES.has(row.executionStatus) && (
          <span className="block text-xs font-normal text-destructive">Tidak berhasil</span>
        )}
      </TableCell>
      {visibleCols.store && <TableCell className="text-sm">{placeOf(row)}</TableCell>}
      {visibleCols.actor && (
        <TableCell className="text-sm text-muted-foreground">{actorOf(row)}</TableCell>
      )}
      {visibleCols.category && (
        <TableCell className="text-sm text-muted-foreground">
          {AUDIT_CATEGORY_LABELS[row.eventCategory]}
        </TableCell>
      )}
    </TableRow>
  )
}

function AuditTable() {
  const cursor = useCursorStack()
  const [category, setCategory] = useUrlParamState<CategoryFilter>(
    'kategori',
    'all',
    CATEGORY_FILTERS
  )
  const query = useAdminAuditQuery({
    category: category === 'all' ? undefined : category,
    cursor: cursor.currentCursor,
    limit: 50
  })

  return (
    <OwnerDataTable
      rows={query.data?.items ?? []}
      getRowId={(row) => row.id}
      searchName="admin-audit-search"
      searchPlaceholder="Cari aktivitas, toko, atau pelaku…"
      matchesSearch={matchesAudit}
      extraFilterContent={
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admin-audit-category">Kategori aktivitas</Label>
          <Select
            name="admin-audit-category"
            value={category}
            onValueChange={(next) => {
              if (!next) return
              setCategory(next as CategoryFilter)
              cursor.reset()
            }}
          >
            <SelectTrigger id="admin-audit-category" className="w-full">
              <SelectValue>{categoryLabel(category)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {CATEGORY_FILTERS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {categoryLabel(option)}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      }
      extraActiveFilterCount={category === 'all' ? 0 : 1}
      onResetExtraFilters={() => {
        setCategory('all')
        cursor.reset()
      }}
      sortOptions={SORTS}
      defaultSortBy="occurredAt"
      defaultSortDir="desc"
      columns={COLUMNS}
      isLoading={query.isPending}
      isError={query.isError}
      onRetry={() => void query.refetch()}
      isRefreshing={query.isFetching && !query.isPending}
      onRefresh={() => void query.refetch()}
      emptyTitle="Tidak ada aktivitas yang cocok"
      emptyDescription="Ubah pencarian atau kategori."
      serverPagination={{
        hasPrevious: cursor.hasPrevious,
        hasMore: query.data?.hasMore ?? false,
        isLoading: query.isFetching,
        onPrevious: cursor.goPrevious,
        onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
      }}
      renderHeader={(visibleCols) => (
        <TableRow>
          <TableHead>Waktu</TableHead>
          <TableHead>Aktivitas</TableHead>
          {visibleCols.store && <TableHead>Toko</TableHead>}
          {visibleCols.actor && <TableHead>Pelaku</TableHead>}
          {visibleCols.category && <TableHead>Kategori</TableHead>}
        </TableRow>
      )}
      renderRow={(row, visibleCols) => <AuditRow row={row} visibleCols={visibleCols} />}
    />
  )
}

export function AuditView() {
  return (
    <AdminGate>
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Catatan Aktivitas"
          description="Perubahan penting di semua toko dan tindakan admin."
        />
        <AuditTable />
      </div>
    </AdminGate>
  )
}
