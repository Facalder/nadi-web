'use client'

import { CheckIcon } from '@phosphor-icons/react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { formatDateTimeId } from '@/shared/format'
import {
  useAcknowledgeInsightMutation,
  useAgentRunsQuery,
  useInsightsQuery
} from '../hooks/use-approvals'
import type { AgentRunItem } from '../types'
import { ApprovalsPageHeader } from './approvals-page-header'

const RUN_STATUS_META: Record<string, { label: string; tone: TableStatusTone }> = {
  completed: { label: 'Selesai', tone: 'active' },
  halted_kill_switch: { label: 'Dihentikan', tone: 'warn' },
  skipped_no_changes: { label: 'Tidak ada perubahan', tone: 'muted' },
  failed: { label: 'Gagal', tone: 'danger' },
  running: { label: 'Berjalan', tone: 'info' }
}

const RUN_FILTERS: readonly OwnerTableFilterDef<AgentRunItem>[] = [
  {
    key: 'status',
    label: 'Filter Status Pemeriksaan',
    options: Object.entries(RUN_STATUS_META).map(([value, meta]) => ({
      value,
      label: meta.label
    })),
    matches: (row, selected) => selected.includes(row.status)
  }
]

const RUN_SORTS: readonly OwnerTableSortDef<AgentRunItem>[] = [
  { value: 'startedAt', label: 'Waktu', compare: (a, b) => a.startedAt.localeCompare(b.startedAt) },
  {
    value: 'triggerType',
    label: 'Pemicu',
    compare: (a, b) => a.triggerType.localeCompare(b.triggerType)
  },
  { value: 'status', label: 'Status', compare: (a, b) => a.status.localeCompare(b.status) }
]

const RUN_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'triggerType', label: 'Pemicu' },
  { id: 'status', label: 'Status' }
]

const matchesRunSearch = (row: AgentRunItem, q: string) =>
  row.triggerType.replaceAll('_', ' ').toLowerCase().includes(q) ||
  (RUN_STATUS_META[row.status]?.label ?? row.status).toLowerCase().includes(q)

function AgentRunsSection({ runsQuery }: { runsQuery: ReturnType<typeof useAgentRunsQuery> }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="type-title text-foreground">Riwayat pemeriksaan</h2>
      <OwnerDataTable
        rows={runsQuery.data?.items ?? []}
        getRowId={(run) => run.id}
        searchName="agent-run-search"
        searchPlaceholder="Cari pemicu atau status pemeriksaan…"
        matchesSearch={matchesRunSearch}
        filters={RUN_FILTERS}
        sortOptions={RUN_SORTS}
        defaultSortBy="startedAt"
        defaultSortDir="desc"
        columns={RUN_COLUMNS}
        isLoading={runsQuery.isPending}
        isError={runsQuery.isError}
        onRetry={() => void runsQuery.refetch()}
        isRefreshing={runsQuery.isFetching && !runsQuery.isPending}
        onRefresh={() => void runsQuery.refetch()}
        emptyTitle="Belum ada riwayat pemeriksaan"
        emptyDescription="Setiap kali asisten memeriksa tokomu, waktu dan hasilnya akan tercatat di sini."
        renderHeader={(visibleCols) => (
          <TableRow>
            <TableHead>Waktu</TableHead>
            {visibleCols.triggerType && <TableHead>Pemicu</TableHead>}
            {visibleCols.status && <TableHead>Status</TableHead>}
          </TableRow>
        )}
        renderRow={(run, visibleCols) => {
          const meta = RUN_STATUS_META[run.status] ?? {
            label: 'Berjalan',
            tone: 'info' as const
          }
          return (
            <TableRow>
              <TableCell className="whitespace-nowrap">{formatDateTimeId(run.startedAt)}</TableCell>
              {visibleCols.triggerType && (
                <TableCell>{run.triggerType.replaceAll('_', ' ')}</TableCell>
              )}
              {visibleCols.status && (
                <TableCell>
                  <TableStatusBadge tone={meta.tone} label={meta.label} />
                </TableCell>
              )}
            </TableRow>
          )
        }}
      />
    </section>
  )
}

export function CheckHistoryView() {
  const insightsQuery = useInsightsQuery({ limit: 20 })
  const runsQuery = useAgentRunsQuery()
  const ackMutation = useAcknowledgeInsightMutation()

  return (
    <div className="flex flex-col gap-6">
      <ApprovalsPageHeader
        title="Riwayat Cek"
        description="Catatan kondisi toko dan waktu asisten memeriksanya."
      />
      <section className="flex flex-col gap-3">
        <h2 className="type-title text-foreground">Catatan kondisi toko</h2>
        {insightsQuery.isPending ? (
          <DataLoadingState rows={3} />
        ) : insightsQuery.isError ? (
          <DataErrorState onRetry={() => void insightsQuery.refetch()} />
        ) : (insightsQuery.data?.items.length ?? 0) === 0 ? (
          <DataEmptyState
            title="Belum ada catatan pemeriksaan"
            description="Tekan Cek Kondisi Toko di kanan atas untuk memulai. Di HP, tombolnya ada di menu titik tiga."
          />
        ) : (
          <div className="flex flex-col gap-3">
            {insightsQuery.data?.items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-border bg-popover p-4 sm:p-5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={item.severity === 'critical' ? 'destructive' : 'secondary'}>
                      {item.severity === 'critical'
                        ? 'Penting'
                        : item.severity === 'warning'
                          ? 'Perhatian'
                          : 'Info'}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTimeId(item.createdAt)}
                    </span>
                  </div>
                  <p className="font-heading text-base font-semibold text-foreground">
                    {item.title}
                  </p>
                  <p className="text-[15px] leading-relaxed text-muted-foreground">
                    {item.summaryText}
                  </p>
                </div>
                {item.acknowledgedAt ? (
                  <Badge variant="outline" className="gap-1">
                    <CheckIcon aria-hidden="true" />
                    <span>Sudah dibaca</span>
                  </Badge>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={ackMutation.isPending}
                    onClick={() => ackMutation.mutate(item.id)}
                  >
                    Tandai dibaca
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
      <AgentRunsSection runsQuery={runsQuery} />
    </div>
  )
}
