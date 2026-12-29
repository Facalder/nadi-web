'use client'

import Link from 'next/link'
import { ArrowsClockwiseIcon, WrenchIcon } from '@phosphor-icons/react'
import type { TableStatusTone } from '@/components/layout/owner-table-cells'
import { DataErrorState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Spinner } from '@/components/ui/spinner'
import { usePlatformStatusQuery } from '@/lib/platform-status'
import { formatNumberId } from '@/shared/format'
import { formatDuration } from '@/shared/monitoring-format'
import type { MaintenanceMode } from '@/shared/platform-schemas'
import { ROUTES } from '@/shared/routes'
import {
  useMonitoringOverviewQuery,
  useMonitoringSystemQuery,
  useRunMonitoringMutation
} from '../hooks/use-monitoring'
import type { MonitoringSystemDto } from '../types'
import {
  NavHoverDot,
  NavHoverFrame,
  NavHoverMetricGrid,
  type NavHoverMetric
} from '@/components/layout/nav-hover-shell'
import { TimeAgo } from './time-ago'

const MAINTENANCE_LABELS: Record<MaintenanceMode, string> = {
  normal: 'Normal',
  read_only: 'Baca saja',
  full: 'Ditutup'
}

function buildRunCheckMetrics(
  latestWatch: MonitoringSystemDto['watchRuns'][number] | undefined,
  isPending: boolean
): NavHoverMetric[] {
  const val = (fn: (run: NonNullable<typeof latestWatch>) => string) =>
    isPending ? '…' : latestWatch ? fn(latestWatch) : 'Belum ada'
  return [
    {
      label: 'Durasi terakhir',
      value: val((run) => formatDuration(run.durationMs)),
      detail: latestWatch ? (latestWatch.trigger === 'manual' ? 'Manual' : 'Otomatis') : 'Menunggu'
    },
    {
      label: 'Baru / Pulih',
      value: val(
        (run) => `${formatNumberId(run.openedCount)} / ${formatNumberId(run.resolvedCount)}`
      ),
      detail: 'Temuan terakhir'
    },
    {
      label: 'Masalah aktif',
      value: val((run) => formatNumberId(run.activeCount)),
      detail: latestWatch && latestWatch.activeCount > 0 ? 'Perlu ditinjau' : 'Stabil',
      tone: latestWatch && latestWatch.activeCount > 0 ? 'danger' : 'default'
    },
    {
      label: 'Email dikirim',
      value: val((run) => formatNumberId(run.emailsSentCount)),
      detail: 'Cek terakhir'
    }
  ]
}

export function RunCheckHoverCard() {
  const runCheck = useRunMonitoringMutation()
  const overviewQuery = useMonitoringOverviewQuery({ suppressGlobalErrorToast: true })
  const systemQuery = useMonitoringSystemQuery({ suppressGlobalErrorToast: true })
  const latestWatch = systemQuery.data?.watchRuns[0]
  const lastRunAt = latestWatch?.startedAt ?? overviewQuery.data?.watch.lastRunAt ?? null
  const isLate = Boolean(overviewQuery.data?.watch.isLate)
  const failed = latestWatch?.status === 'failed'
  const tone: TableStatusTone =
    overviewQuery.isPending && systemQuery.isPending
      ? 'muted'
      : runCheck.isPending
        ? 'info'
        : failed
          ? 'danger'
          : isLate
            ? 'warn'
            : 'active'
  const badgeLabel = runCheck.isPending
    ? 'Memeriksa'
    : failed
      ? 'Gagal'
      : isLate
        ? 'Terlambat'
        : 'Terbaru'

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={runCheck.isPending ? 'Memeriksa sistem dan toko' : 'Periksa Sekarang'}
            disabled={runCheck.isPending}
            onClick={() => runCheck.mutate()}
            className="relative hidden @4xl/header:inline-flex"
          />
        }
      >
        {runCheck.isPending ? (
          <Spinner aria-hidden="true" />
        ) : (
          <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
        )}
        <NavHoverDot tone={tone} />
      </HoverCardTrigger>
      <NavHoverFrame
        title="Periksa Sekarang"
        subtitle={
          lastRunAt ? (
            <>
              Terakhir dicek <TimeAgo value={lastRunAt} />
            </>
          ) : (
            'Belum pernah dijalankan'
          )
        }
        badge={
          overviewQuery.isPending && systemQuery.isPending ? null : { tone, label: badgeLabel }
        }
        footer="Klik tombol untuk menjalankan pemeriksaan manual"
      >
        {systemQuery.isError && overviewQuery.isError ? (
          <DataErrorState
            message="Riwayat pemeriksaan belum bisa dimuat."
            onRetry={() => {
              void systemQuery.refetch()
              void overviewQuery.refetch()
            }}
          />
        ) : (
          <NavHoverMetricGrid metrics={buildRunCheckMetrics(latestWatch, systemQuery.isPending)} />
        )}
      </NavHoverFrame>
    </HoverCard>
  )
}

export function ControlsHoverCard() {
  const statusQuery = usePlatformStatusQuery()
  const status = statusQuery.data
  const maintenanceActive = Boolean(status && status.maintenanceMode !== 'normal')
  const hasAttention = Boolean(
    status &&
    (!status.registrationEnabled ||
      status.aiGlobalPaused ||
      status.announcement?.enabled ||
      status.scheduledMaintenance)
  )
  const tone: TableStatusTone = statusQuery.isPending
    ? 'muted'
    : maintenanceActive
      ? 'danger'
      : hasAttention
        ? 'warn'
        : 'active'
  const badgeLabel = maintenanceActive
    ? 'Pemeliharaan'
    : hasAttention
      ? 'Ada setelan aktif'
      : 'Normal'
  const metrics: NavHoverMetric[] = [
    {
      label: 'Mode platform',
      value: status ? MAINTENANCE_LABELS[status.maintenanceMode] : '…',
      detail: status?.scheduledMaintenance ? 'Ada jadwal berikut' : 'Saat ini',
      tone: maintenanceActive ? 'danger' : status?.scheduledMaintenance ? 'warn' : 'default'
    },
    {
      label: 'Pendaftaran',
      value: status ? (status.registrationEnabled ? 'Dibuka' : 'Ditutup') : '…',
      detail: 'Toko baru',
      tone: status && !status.registrationEnabled ? 'warn' : 'default'
    },
    {
      label: 'Asisten AI',
      value: status ? (status.aiGlobalPaused ? 'Dijeda' : 'Aktif') : '…',
      detail: 'Seluruh toko',
      tone: status?.aiGlobalPaused ? 'warn' : 'default'
    },
    {
      label: 'Spanduk info',
      value: status ? (status.announcement?.enabled ? 'Aktif' : 'Nonaktif') : '…',
      detail: status?.announcement?.enabled
        ? status.announcement.tone === 'warning'
          ? 'Peringatan'
          : 'Informasi'
        : 'Tidak tampil'
    }
  ]

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            variant="outline"
            size={maintenanceActive ? 'default' : 'icon'}
            nativeButton={false}
            aria-label={
              maintenanceActive ? 'Pemeliharaan aktif, buka Kontrol Platform' : 'Kontrol Platform'
            }
            className="relative hidden gap-1.5 @2xl/header:inline-flex"
            render={<Link href={ROUTES.ADMIN_CONTROLS} />}
          />
        }
      >
        <WrenchIcon weight="duotone" aria-hidden="true" />
        <NavHoverDot
          tone={tone}
          inlineClassName={maintenanceActive ? '@3xl/header:static @3xl/header:ring-0' : undefined}
        />
        {maintenanceActive && <span className="hidden @3xl/header:inline">Pemeliharaan</span>}
      </HoverCardTrigger>
      <NavHoverFrame
        title="Kontrol Platform"
        subtitle={
          statusQuery.isPending
            ? 'Memuat status kontrol…'
            : status
              ? `Versi ${status.appVersion}`
              : 'Status kontrol belum tersedia'
        }
        badge={status ? { tone, label: badgeLabel } : null}
        footer="Klik tombol untuk mengubah kontrol platform"
      >
        {statusQuery.isError ? (
          <DataErrorState
            message="Status kontrol platform belum bisa dimuat."
            onRetry={() => void statusQuery.refetch()}
          />
        ) : (
          <NavHoverMetricGrid metrics={metrics} />
        )}
      </NavHoverFrame>
    </HoverCard>
  )
}
