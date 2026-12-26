'use client'

import { CheckIcon, InfoIcon, WarningCircleIcon, WarningOctagonIcon } from '@phosphor-icons/react'
import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import type { AiAgentTriggerType } from '@/shared/enums'
import { formatDateTimeId } from '@/shared/format'
import {
  useAcknowledgeInsightMutation,
  useAgentRunsQuery,
  useInsightsQuery
} from '../hooks/use-approvals'
import type { AgentRunItem } from '../types'
import { ApprovalsPageHeader } from './approvals-page-header'
import { DecidedList } from './decided-list'

const RUN_STATUS_META: Record<string, { label: string; tone: TableStatusTone }> = {
  completed: { label: 'Selesai', tone: 'active' },
  halted_kill_switch: { label: 'Dihentikan', tone: 'warn' },
  skipped_no_changes: { label: 'Tidak ada perubahan', tone: 'muted' },
  failed: { label: 'Gagal', tone: 'danger' },
  running: { label: 'Berjalan', tone: 'info' }
}

const TRIGGER_LABELS: Record<AiAgentTriggerType, string> = {
  proactive_scan: 'Data toko berubah',
  scheduled_daily: 'Jadwal harian',
  scheduled_weekly: 'Jadwal mingguan',
  scheduled_monthly: 'Jadwal bulanan',
  scheduled_yearly: 'Jadwal tahunan',
  post_import: 'Setelah impor',
  low_stock_event: 'Stok menipis',
  manual: 'Kamu yang meminta'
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
    compare: (a, b) => TRIGGER_LABELS[a.triggerType].localeCompare(TRIGGER_LABELS[b.triggerType])
  },
  { value: 'status', label: 'Status', compare: (a, b) => a.status.localeCompare(b.status) }
]

const RUN_COLUMNS: readonly OwnerTableColumnDef[] = [
  { id: 'triggerType', label: 'Pemicu' },
  { id: 'status', label: 'Status' }
]

const matchesRunSearch = (row: AgentRunItem, q: string) =>
  TRIGGER_LABELS[row.triggerType].toLowerCase().includes(q) ||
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
              {visibleCols.triggerType && <TableCell>{TRIGGER_LABELS[run.triggerType]}</TableCell>}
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
              <Alert
                key={item.id}
                variant={
                  item.severity === 'critical'
                    ? 'destructive'
                    : item.severity === 'warning'
                      ? 'warning'
                      : 'info'
                }
                role={item.severity === 'critical' ? 'alert' : 'status'}
              >
                {item.severity === 'critical' ? (
                  <WarningOctagonIcon weight="duotone" aria-hidden="true" />
                ) : item.severity === 'warning' ? (
                  <WarningCircleIcon weight="duotone" aria-hidden="true" />
                ) : (
                  <InfoIcon weight="duotone" aria-hidden="true" />
                )}
                <AlertTitle className="flex flex-wrap items-center gap-2">
                  <span>{item.title}</span>
                  <span className="font-sans text-xs font-normal text-muted-foreground">
                    {formatDateTimeId(item.createdAt)}
                  </span>
                </AlertTitle>
                <AlertDescription>{item.summaryText}</AlertDescription>
                <AlertAction>
                  {item.acknowledgedAt ? (
                    <Badge variant="outline" className="gap-1">
                      <CheckIcon aria-hidden="true" />
                      <span>Sudah dibaca</span>
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={ackMutation.isPending}
                      onClick={() => ackMutation.mutate(item.id)}
                    >
                      Tandai dibaca
                    </Button>
                  )}
                </AlertAction>
              </Alert>
            ))}
          </div>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="type-title text-foreground">Keputusan sebelumnya</h2>
        <DecidedList />
      </section>
      <AgentRunsSection runsQuery={runsQuery} />
    </div>
  )
}
