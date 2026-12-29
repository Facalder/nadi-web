'use client'

import Link from 'next/link'
import { useState } from 'react'
import { PulseIcon } from '@phosphor-icons/react'
import { PiePlot } from '@/components/layout/chart-lazy'
import { DataEmptyState, DataErrorState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'
import {
  useMonitoringOverviewQuery,
  useMonitoringSystemQuery,
  useMonitoringTrendsQuery
} from '../hooks/use-monitoring'
import type { MonitoringSystemDto, MonitoringTrendsDto } from '../types'
import { NavHoverDot, NavHoverFrame, NavHoverMetricGrid } from '@/components/layout/nav-hover-shell'
import {
  buildPerformanceMetrics,
  buildUsageDataset,
  resolveHealthStatus,
  resolveMonitoringPeek,
  TAB_FOOTER_NOTES,
  type UsageTab
} from './monitoring-hover-data'
import { TimeAgo } from './time-ago'

function UsagePieSection({
  tab,
  onTabChange,
  trends,
  system,
  isPending,
  isError,
  onRetry
}: {
  tab: UsageTab
  onTabChange: (tab: UsageTab) => void
  trends: MonitoringTrendsDto | undefined
  system: MonitoringSystemDto | undefined
  isPending: boolean
  isError: boolean
  onRetry: () => void
}) {
  const dataset = buildUsageDataset(tab, trends, system)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-heading text-sm font-semibold text-foreground">
          Distribusi pemakaian
        </span>
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-label="Pilih grafik pemakaian"
          value={[tab]}
          onValueChange={(values) => {
            const next = values[0] as UsageTab | undefined
            if (next) onTabChange(next)
          }}
        >
          <ToggleGroupItem value="features">Fitur</ToggleGroupItem>
          <ToggleGroupItem value="tokens">Token AI</ToggleGroupItem>
          <ToggleGroupItem value="errors">Galat</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {isPending ? (
        <Skeleton className="h-44 w-full rounded-xl" />
      ) : isError || !dataset ? (
        <DataErrorState
          message="Grafik pemakaian belum bisa dimuat. Coba muat ulang ringkasan platform."
          onRetry={onRetry}
        />
      ) : dataset.items.length === 0 ? (
        <DataEmptyState
          title={dataset.emptyTitle}
          description={dataset.emptyDescription}
          className="p-4"
        />
      ) : (
        <PiePlot
          key={tab}
          ariaLabel={dataset.ariaLabel}
          items={dataset.items}
          totalLabel={dataset.totalLabel}
          totalValue={dataset.totalValue}
        />
      )}
    </div>
  )
}

export function MonitoringHoverCard() {
  const [open, setOpen] = useState(false)
  const [usageTab, setUsageTab] = useState<UsageTab>('features')
  const overviewQuery = useMonitoringOverviewQuery({ suppressGlobalErrorToast: true })
  const systemQuery = useMonitoringSystemQuery({ suppressGlobalErrorToast: true })
  const trendsQuery = useMonitoringTrendsQuery(30, {
    enabled: open,
    suppressGlobalErrorToast: true
  })

  const health = resolveHealthStatus(overviewQuery.data, systemQuery.data)
  const topPending = overviewQuery.isPending && systemQuery.isPending
  const topError = overviewQuery.isError && systemQuery.isError
  const pieQuery = usageTab === 'features' ? trendsQuery : systemQuery
  const lastRunAt = overviewQuery.data?.watch.lastRunAt
  const servicePrefix =
    health.total > 0 ? `${health.healthy}/${health.total} layanan normal · ` : ''
  const metrics = buildPerformanceMetrics(
    overviewQuery.data,
    systemQuery.data,
    overviewQuery.isPending,
    systemQuery.isPending
  ).map((metric) => ({
    label: metric.label,
    value: metric.value,
    detail: metric.detail,
    tone: metric.danger ? ('danger' as const) : ('default' as const)
  }))
  const peek = resolveMonitoringPeek(health, topPending || topError)

  function retryAll() {
    void overviewQuery.refetch()
    void systemQuery.refetch()
    void trendsQuery.refetch()
  }

  return (
    <HoverCard open={open} onOpenChange={setOpen}>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            variant="outline"
            nativeButton={false}
            aria-label={peek.ariaLabel}
            className="relative hidden gap-1.5 @2xl/header:inline-flex"
            render={<Link href={ROUTES.ADMIN_MONITORING} />}
          />
        }
      >
        <PulseIcon weight="duotone" aria-hidden="true" />
        <NavHoverDot tone={peek.tone} inlineClassName="@5xl/header:static @5xl/header:ring-0" />
        <span className="hidden whitespace-nowrap @5xl/header:inline">Pemantauan</span>
        {peek.tag && (
          <span
            className={cn(
              'type-numeric hidden text-xs font-medium whitespace-nowrap @5xl/header:inline',
              health.tone === 'danger'
                ? 'text-destructive'
                : health.tone === 'warn'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-muted-foreground'
            )}
          >
            · {peek.tag}
          </span>
        )}
      </HoverCardTrigger>
      <NavHoverFrame
        wide
        title="Pemantauan Platform"
        subtitle={
          topPending ? (
            'Memuat status layanan…'
          ) : topError ? (
            'Ringkasan belum tersedia'
          ) : lastRunAt ? (
            <>
              {servicePrefix}Dicek <TimeAgo value={lastRunAt} />
            </>
          ) : (
            `${servicePrefix}Belum pernah dicek`
          )
        }
        badge={topPending || topError ? null : { tone: health.tone, label: health.label }}
        footer={TAB_FOOTER_NOTES[usageTab]}
      >
        {topPending ? (
          <Skeleton className="h-32 w-full rounded-lg" />
        ) : topError ? (
          <DataErrorState
            message="Ringkasan performa belum bisa dimuat. Periksa koneksi lalu coba lagi."
            onRetry={retryAll}
          />
        ) : (
          <NavHoverMetricGrid metrics={metrics} />
        )}
        {!topError && (
          <UsagePieSection
            tab={usageTab}
            onTabChange={setUsageTab}
            trends={trendsQuery.data}
            system={systemQuery.data}
            isPending={pieQuery.isPending}
            isError={pieQuery.isError}
            onRetry={() => void pieQuery.refetch()}
          />
        )}
      </NavHoverFrame>
    </HoverCard>
  )
}
