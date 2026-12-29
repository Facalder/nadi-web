'use client'

import type { ReactNode } from 'react'
import { ChartRanked } from '@/components/layout/chart-ranked'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { DataEmptyState } from '@/components/layout/state-views'
import { Panel, PanelContent } from '@/components/ui/panel'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDateTimeId, formatNumberId } from '@/shared/format'
import {
  CRON_STATUS_LABELS,
  ERROR_SOURCE_LABELS,
  formatCronLabel,
  formatDuration,
  WATCH_AI_LABELS
} from '@/shared/monitoring-format'
import type { MonitoringSystemDto } from '../types'
import { TimeAgo } from './time-ago'

const MUTED = 'text-muted-foreground'
const NUMERIC = 'type-numeric text-right'

function HistoryTable({
  caption,
  columns,
  children
}: {
  caption: string
  columns: ReadonlyArray<{ label: string; numeric?: boolean }>
  children: ReactNode
}) {
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow>
          {columns.map((column) => (
            <TableHead key={column.label} className={column.numeric ? 'text-right' : undefined}>
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  )
}

function ErrorGroupsTable({ rows }: { rows: MonitoringSystemDto['errorGroups'] }) {
  if (rows.length === 0) {
    return (
      <DataEmptyState
        title="Tidak ada kegagalan dalam 24 jam"
        description="Kegagalan server, halaman, dan email akan dikelompokkan di sini."
      />
    )
  }
  return (
    <HistoryTable
      caption="Kegagalan dalam 24 jam terakhir"
      columns={[
        { label: 'Kegagalan' },
        { label: 'Sumber' },
        { label: 'Alamat' },
        { label: 'Jumlah', numeric: true },
        { label: 'Terakhir' }
      ]}
    >
      {rows.map((row) => (
        <TableRow key={`${row.source}:${row.code}:${row.statusCode}:${row.routePattern}`}>
          <TableCell className="type-mono text-xs text-foreground">
            {row.code}
            {row.statusCode > 0 ? ` · ${row.statusCode}` : ''}
          </TableCell>
          <TableCell className={MUTED}>{ERROR_SOURCE_LABELS[row.source]}</TableCell>
          <TableCell className="type-mono max-w-80 text-xs break-all text-muted-foreground">
            {row.routePattern}
          </TableCell>
          <TableCell className={NUMERIC}>{formatNumberId(row.occurrences)}</TableCell>
          <TableCell className="whitespace-nowrap text-muted-foreground">
            <TimeAgo value={row.lastOccurredAt} />
          </TableCell>
        </TableRow>
      ))}
    </HistoryTable>
  )
}

const RUN_TONES: Record<string, TableStatusTone> = {
  completed: 'active',
  failed: 'danger',
  running: 'info',
  skipped_maintenance: 'muted'
}

function WatchRunsTable({ rows }: { rows: MonitoringSystemDto['watchRuns'] }) {
  if (rows.length === 0) {
    return (
      <DataEmptyState
        title="Pemantauan belum pernah berjalan"
        description="Pemeriksaan pertama tercatat setelah jadwal otomatis aktif."
      />
    )
  }
  return (
    <HistoryTable
      caption="Riwayat pemantauan otomatis"
      columns={[
        { label: 'Waktu' },
        { label: 'Status' },
        { label: 'Temuan' },
        { label: 'Analisis' },
        { label: 'Email', numeric: true },
        { label: 'Lama', numeric: true }
      ]}
    >
      {rows.map((run) => (
        <TableRow key={run.id}>
          <TableCell className="whitespace-nowrap text-foreground">
            {formatDateTimeId(run.startedAt)}
            <span className="block text-xs text-muted-foreground">
              {run.trigger === 'manual' ? 'Diminta admin' : 'Otomatis'}
              {run.storesChecked ? ' · toko dan layanan' : ' · layanan'}
            </span>
          </TableCell>
          <TableCell>
            <TableStatusBadge
              tone={RUN_TONES[run.status]}
              label={
                run.status === 'completed'
                  ? 'Selesai'
                  : run.status === 'failed'
                    ? 'Gagal'
                    : 'Berjalan'
              }
            />
          </TableCell>
          <TableCell className={MUTED}>
            {run.status === 'failed'
              ? (run.errorCode ?? 'Tidak diketahui')
              : `${formatNumberId(run.openedCount)} baru · ${formatNumberId(run.resolvedCount)} pulih · ${formatNumberId(run.activeCount)} aktif`}
          </TableCell>
          <TableCell className={MUTED}>{WATCH_AI_LABELS[run.aiStatus]}</TableCell>
          <TableCell className={NUMERIC}>{formatNumberId(run.emailsSentCount)}</TableCell>
          <TableCell className={NUMERIC}>{formatDuration(run.durationMs)}</TableCell>
        </TableRow>
      ))}
    </HistoryTable>
  )
}

function CronRunsTable({ rows }: { rows: MonitoringSystemDto['cronRuns'] }) {
  if (rows.length === 0) {
    return (
      <DataEmptyState
        title="Jadwal otomatis belum pernah berjalan"
        description="Jadwal aktif setelah aplikasi dipasang di Cloudflare."
      />
    )
  }
  return (
    <HistoryTable
      caption="Riwayat jadwal otomatis"
      columns={[
        { label: 'Waktu' },
        { label: 'Status' },
        { label: 'Toko diperiksa' },
        { label: 'Lama', numeric: true }
      ]}
    >
      {rows.map((run) => (
        <TableRow key={run.id}>
          <TableCell className="whitespace-nowrap text-foreground">
            {formatDateTimeId(run.startedAt)}
            <span className="block text-xs text-muted-foreground">
              {formatCronLabel(run.cronExpression)}
            </span>
          </TableCell>
          <TableCell>
            <TableStatusBadge tone={RUN_TONES[run.status]} label={CRON_STATUS_LABELS[run.status]} />
          </TableCell>
          <TableCell className={MUTED}>
            {formatNumberId(run.workspacesScannedCount)} dari{' '}
            {formatNumberId(run.workspacesDueCount)}
            {run.workspacesFailedCount > 0
              ? ` · ${formatNumberId(run.workspacesFailedCount)} gagal`
              : ''}
            {run.errorCode ? ` · ${run.errorCode}` : ''}
          </TableCell>
          <TableCell className={NUMERIC}>{formatDuration(run.durationMs)}</TableCell>
        </TableRow>
      ))}
    </HistoryTable>
  )
}

function ModelUsage({ models }: { models: MonitoringSystemDto['aiModels'] }) {
  if (models.length === 0) {
    return (
      <DataEmptyState
        title="Belum ada pemakaian AI dalam 7 hari"
        description="Token per model akan terlihat setelah asisten dipakai."
      />
    )
  }
  return (
    <Panel variant="muted">
      <PanelContent className="p-5">
        <ChartRanked
          ariaLabel="Pemakaian token per model dalam 7 hari"
          barClassName="bg-chart-1"
          items={models.map((model) => ({
            id: model.modelId,
            label: model.modelId,
            value: model.inputTokens + model.outputTokens,
            valueText: `${formatNumberId(model.inputTokens + model.outputTokens)} token`,
            detail: `${formatNumberId(model.requests)} permintaan · ${formatNumberId(model.inputTokens)} masuk · ${formatNumberId(model.outputTokens)} keluar`
          }))}
        />
      </PanelContent>
    </Panel>
  )
}

export function SystemHistory({ system }: { system: MonitoringSystemDto }) {
  return (
    <Tabs defaultValue="errors" className="flex flex-col gap-4">
      <div className="overflow-x-auto">
        <TabsList aria-label="Riwayat sistem" className="max-w-none justify-start">
          <TabsTrigger value="errors">Kegagalan</TabsTrigger>
          <TabsTrigger value="watch">Pemantauan</TabsTrigger>
          <TabsTrigger value="cron">Jadwal otomatis</TabsTrigger>
          <TabsTrigger value="models">Pemakaian AI</TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="errors">
        <ErrorGroupsTable rows={system.errorGroups} />
      </TabsContent>
      <TabsContent value="watch">
        <WatchRunsTable rows={system.watchRuns} />
      </TabsContent>
      <TabsContent value="cron">
        <CronRunsTable rows={system.cronRuns} />
      </TabsContent>
      <TabsContent value="models">
        <ModelUsage models={system.aiModels} />
      </TabsContent>
    </Tabs>
  )
}
