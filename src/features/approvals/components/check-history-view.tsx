'use client'

import {
  OwnerDataTable,
  type OwnerTableColumnDef,
  type OwnerTableFilterDef,
  type OwnerTableSortDef
} from '@/components/layout/owner-data-table'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { Badge } from '@/components/ui/badge'
import { Panel } from '@/components/ui/panel'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthMeQuery } from '@/features/auth'
import type { AiAgentTriggerType } from '@/shared/enums'
import { formatDateTimeId, formatNumberId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import {
  useAcknowledgeInsightMutation,
  useAgentRunsQuery,
  useInsightsQuery,
  useProposalsQuery
} from '../hooks/use-approvals'
import type { AgentRunItem } from '../types'
import { ApprovalsPageHeader } from './approvals-page-header'
import { CheckHistoryInsights } from './check-history-insights'
import { CollaborationReportPanel } from './collaboration-report-panel'
import { DecidedList, isDecidedProposal } from './decided-list'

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

function HistorySummaryBand({
  unreadCount,
  decidedCount,
  latestRun
}: {
  unreadCount: number
  decidedCount: number
  latestRun: AgentRunItem | null
}) {
  const latestMeta = latestRun ? (RUN_STATUS_META[latestRun.status] ?? null) : null
  return (
    <Panel
      variant="muted"
      aria-label="Ringkasan riwayat pemeriksaan"
      className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3"
    >
      <div className="flex min-w-0 flex-col gap-1 bg-card p-5">
        <span className="text-sm font-medium text-muted-foreground">Catatan belum dibaca</span>
        <span className="type-heading type-numeric text-foreground">
          {formatNumberId(unreadCount)}
        </span>
        <span className="text-sm text-muted-foreground">
          {unreadCount > 0 ? 'Perlu kamu periksa' : 'Semua catatan sudah dibaca'}
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-1 bg-card p-5">
        <span className="text-sm font-medium text-muted-foreground">Keputusan tercatat</span>
        <span className="type-heading type-numeric text-foreground">
          {formatNumberId(decidedCount)}
        </span>
        <span className="text-sm text-muted-foreground">Disetujui, otomatis, atau ditolak</span>
      </div>
      <div className="flex min-w-0 flex-col gap-1 bg-card p-5">
        <span className="text-sm font-medium text-muted-foreground">Pemeriksaan terakhir</span>
        <span className="type-title type-numeric text-foreground">
          {latestRun ? formatDateTimeId(latestRun.startedAt) : 'Belum pernah'}
        </span>
        <span className="text-sm text-muted-foreground">
          {latestRun
            ? `${TRIGGER_LABELS[latestRun.triggerType]}${latestMeta ? ` · ${latestMeta.label}` : ''}`
            : 'Tekan Cek Kondisi Toko untuk mulai'}
        </span>
      </div>
    </Panel>
  )
}

function AgentRunsTable({ runsQuery }: { runsQuery: ReturnType<typeof useAgentRunsQuery> }) {
  return (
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
            <TableCell className="type-numeric whitespace-nowrap">
              {formatDateTimeId(run.startedAt)}
            </TableCell>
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
  )
}

export function CheckHistoryView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const insightsQuery = useInsightsQuery({ limit: 30 })
  const proposalsQuery = useProposalsQuery({ limit: 50 })
  const runsQuery = useAgentRunsQuery()
  const ackMutation = useAcknowledgeInsightMutation()

  const insights = insightsQuery.data?.items ?? []
  const unreadCount = insights.filter((item) => !item.acknowledgedAt).length
  const decidedCount = (proposalsQuery.data?.items ?? []).filter(isDecidedProposal).length
  const latestRun = runsQuery.data?.items[0] ?? null

  return (
    <div className="flex flex-col gap-6">
      <ApprovalsPageHeader
        title="Riwayat Cek"
        description="Catatan kondisi toko dan waktu asisten memeriksanya."
      />
      <HistorySummaryBand
        unreadCount={unreadCount}
        decidedCount={decidedCount}
        latestRun={latestRun}
      />
      <Tabs defaultValue="insights" className="flex flex-col gap-4">
        <TabsList aria-label="Bagian riwayat pemeriksaan" className="w-fit flex-wrap">
          <TabsTrigger value="insights" className="gap-2">
            <span>Catatan Kondisi</span>
            {unreadCount > 0 && (
              <Badge variant="default" className="type-numeric h-5 min-w-5 px-1.5">
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="decisions">Keputusan ({decidedCount})</TabsTrigger>
          <TabsTrigger value="report">Rapor & Hasil</TabsTrigger>
          <TabsTrigger value="runs">Log Pemeriksaan</TabsTrigger>
        </TabsList>
        <TabsContent value="insights" className="mt-0">
          <CheckHistoryInsights
            items={insights}
            isPending={insightsQuery.isPending}
            isError={insightsQuery.isError}
            onRetry={() => void insightsQuery.refetch()}
            ackPending={ackMutation.isPending}
            onAcknowledge={(id) => ackMutation.mutate(id)}
            onAcknowledgeAll={(ids) => {
              void Promise.all(ids.map((id) => ackMutation.mutateAsync(id)))
            }}
            canManageStock={hasPermission(permissions, 'products:manage')}
            canCreateOrder={hasPermission(permissions, 'suppliers:manage')}
          />
        </TabsContent>
        <TabsContent value="decisions" className="mt-0">
          <DecidedList />
        </TabsContent>
        <TabsContent value="report" className="mt-0">
          <CollaborationReportPanel canGovern={hasPermission(permissions, 'ai:governance')} />
        </TabsContent>
        <TabsContent value="runs" className="mt-0">
          <AgentRunsTable runsQuery={runsQuery} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
