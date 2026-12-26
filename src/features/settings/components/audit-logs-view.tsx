'use client'

import { useState } from 'react'
import { toast } from '@/lib/toast'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { PageHeaderButton } from '@/components/layout/page-header'
import { AccessDeniedState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { useAuthMeQuery } from '@/features/auth'
import { useCursorStack, useUrlParamState } from '@/hooks/use-table-state'
import { AUDIT_EVENT_CATEGORIES } from '@/shared/enums'
import { AUDIT_CATEGORY_LABELS, formatDateTimeId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { formatAuditAction } from '@/shared/rbac-labels'
import { useAuditLogsQuery } from '../hooks/use-settings'
import type { AuditLogItem } from '../types'
import { AuditDetailSheet } from './audit-detail-sheet'

const AUDIT_SORTS: readonly OwnerTableSortDef<AuditLogItem>[] = [
  {
    value: 'occurredAt',
    label: 'Waktu',
    compare: (a, b) => a.occurredAt.localeCompare(b.occurredAt)
  },
  {
    value: 'action',
    label: 'Aktivitas',
    compare: (a, b) => formatAuditAction(a.action).localeCompare(formatAuditAction(b.action))
  },
  {
    value: 'actorRole',
    label: 'Pelaku',
    compare: (a, b) =>
      (a.actorName ?? a.actorRole ?? 'Sistem').localeCompare(b.actorName ?? b.actorRole ?? 'Sistem')
  }
]

const AUDIT_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'category', label: 'Kategori' },
  { id: 'action', label: 'Aktivitas' },
  { id: 'actor', label: 'Pelaku' }
]

const matchesAuditSearch = (row: AuditLogItem, q: string) =>
  formatAuditAction(row.action).toLowerCase().includes(q) ||
  row.action.toLowerCase().includes(q) ||
  AUDIT_CATEGORY_LABELS[row.eventCategory].toLowerCase().includes(q) ||
  (row.actorName ?? '').toLowerCase().includes(q) ||
  (row.actorRole ?? 'sistem').toLowerCase().includes(q)

function AuditHeaderActions(props: {
  category: string
  onCategoryChange: (next: string) => void
  isFetching: boolean
  onRefresh: () => void
}) {
  return (
    <>
      <Select
        value={props.category}
        onValueChange={(next) => {
          if (next) props.onCategoryChange(next)
        }}
      >
        <SelectTrigger className="w-48" aria-label="Filter kategori catatan aktivitas">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="all">Semua kategori</SelectItem>
            {AUDIT_EVENT_CATEGORIES.map((cat) => (
              <SelectItem key={cat} value={cat}>
                {AUDIT_CATEGORY_LABELS[cat]}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <PageHeaderButton disabled={props.isFetching} onClick={props.onRefresh}>
        {props.isFetching ? 'Memuat…' : 'Muat Ulang'}
      </PageHeaderButton>
    </>
  )
}

type AuditCategoryFilter = 'all' | (typeof AUDIT_EVENT_CATEGORIES)[number]
const AUDIT_CATEGORY_OPTIONS: readonly AuditCategoryFilter[] = ['all', ...AUDIT_EVENT_CATEGORIES]

function renderAuditHeader(visibleCols: Record<string, boolean>) {
  return (
    <TableRow>
      <TableHead>Waktu</TableHead>
      {visibleCols.category && <TableHead>Kategori</TableHead>}
      {visibleCols.action && <TableHead>Aktivitas</TableHead>}
      {visibleCols.actor && <TableHead>Pelaku</TableHead>}
      <TableHead className="w-24 text-right">
        <span className="sr-only">Detail</span>
      </TableHead>
    </TableRow>
  )
}

export function AuditLogsView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canRead = hasPermission(permissions, 'audit:read')
  const cursor = useCursorStack()
  const [category, setCategory] = useUrlParamState<AuditCategoryFilter>(
    'category',
    'all',
    AUDIT_CATEGORY_OPTIONS
  )
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null)
  const query = useAuditLogsQuery(
    {
      eventCategory: category === 'all' ? undefined : category,
      cursor: cursor.currentCursor,
      limit: 50
    },
    canRead
  )
  const items = query.data?.items ?? []

  if (meQuery.isPending) return <DataLoadingState rows={4} />
  if (!canRead) return <AccessDeniedState />

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight">Catatan Aktivitas</h2>
          <p className="text-sm text-muted-foreground">
            Jejak perubahan penting di toko agar pemilik selalu tenang dan mudah melacak kejadian.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AuditHeaderActions
            category={category}
            onCategoryChange={(next) => {
              if (AUDIT_CATEGORY_OPTIONS.includes(next as AuditCategoryFilter)) {
                setCategory(next as AuditCategoryFilter)
                cursor.reset()
              }
            }}
            isFetching={query.isFetching}
            onRefresh={() => {
              void query.refetch().then((result) => {
                if (!result.isError) toast.success('Data berhasil dimuat ulang.')
              })
            }}
          />
        </div>
      </div>

      <OwnerDataTable
        rows={items}
        getRowId={(log) => log.id}
        searchName="audit-search"
        searchPlaceholder="Cari aktivitas, kategori, atau pelaku…"
        matchesSearch={matchesAuditSearch}
        sortOptions={AUDIT_SORTS}
        defaultSortBy="occurredAt"
        defaultSortDir="desc"
        columns={AUDIT_COLUMNS}
        hasActionsColumn
        isLoading={query.isPending}
        isError={query.isError}
        onRetry={() => void query.refetch()}
        isRefreshing={query.isFetching && !query.isPending}
        onRefresh={() => void query.refetch()}
        emptyTitle="Belum ada catatan aktivitas"
        emptyDescription="Perubahan stok, persetujuan izin, dan pengaturan toko akan tercatat di sini."
        serverPagination={{
          hasPrevious: cursor.hasPrevious,
          hasMore: query.data?.hasMore ?? false,
          isLoading: query.isFetching,
          onPrevious: cursor.goPrevious,
          onNext: () => cursor.goNext(query.data?.nextCursor ?? null)
        }}
        renderHeader={renderAuditHeader}
        renderRow={(log, visibleCols) => (
          <TableRow>
            <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
              {formatDateTimeId(log.occurredAt)}
            </TableCell>
            {visibleCols.category && (
              <TableCell>
                <Badge variant="secondary">{AUDIT_CATEGORY_LABELS[log.eventCategory]}</Badge>
              </TableCell>
            )}
            {visibleCols.action && (
              <TableCell className="font-medium text-foreground">
                {formatAuditAction(log.action)}
              </TableCell>
            )}
            {visibleCols.actor && (
              <TableCell className="text-sm text-muted-foreground">
                {log.actorName
                  ? `${log.actorName}${log.actorRole ? ` (${log.actorRole})` : ''}`
                  : (log.actorRole ?? 'Sistem')}
              </TableCell>
            )}
            <TableCell className="text-right">
              <TableRowActions
                rowLabel={formatAuditAction(log.action)}
                moreActions={[{ label: 'Lihat Detail', onSelect: () => setSelectedLog(log) }]}
              />
            </TableCell>
          </TableRow>
        )}
      />
      <AuditDetailSheet log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  )
}
