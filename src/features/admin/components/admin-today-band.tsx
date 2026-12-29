import Link from 'next/link'
import type { ComponentType } from 'react'
import { RobotIcon, StorefrontIcon, TrendUpIcon, WarningOctagonIcon } from '@phosphor-icons/react'
import { Panel } from '@/components/ui/panel'
import { formatNumberId } from '@/shared/format'
import { compareWithBefore, sharePercent } from '@/shared/monitoring-format'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'
import type { MonitoringOverviewDto } from '../types'

type MetricIcon = ComponentType<{
  weight?: 'duotone'
  className?: string
  'aria-hidden'?: boolean
}>

type MetricSpec = {
  href: string
  label: string
  icon: MetricIcon
  tone?: 'primary' | 'danger' | 'amber'
  value: string
  subtext: string
}

const CELL_CLASS =
  'flex min-w-0 flex-col gap-1.5 bg-card p-4 sm:p-5 transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring'

function buildMetricSpecs(today: MonitoringOverviewDto['today']): MetricSpec[] {
  return [
    {
      href: ROUTES.ADMIN_WORKSPACES,
      label: 'Toko berjualan',
      icon: StorefrontIcon,
      value: formatNumberId(today.storesSelling),
      subtext: `dari ${formatNumberId(today.activeStores)} aktif · minggu lalu ${formatNumberId(today.storesSellingLastWeek)}`
    },
    {
      href: ROUTES.ADMIN_USERS,
      label: 'Pertumbuhan, 7 hari',
      icon: TrendUpIcon,
      value: `${formatNumberId(today.newStores7d)} toko`,
      subtext: `${formatNumberId(today.newUsers7d)} pengguna baru`
    },
    {
      href: ROUTES.ADMIN_SYSTEM,
      label: 'Asisten AI, 24 jam',
      icon: RobotIcon,
      tone: today.aiFailed24h > 0 ? 'amber' : 'primary',
      value: formatNumberId(today.aiFinished24h),
      subtext:
        today.aiFailed24h > 0
          ? `${formatNumberId(today.aiFailed24h)} gagal (${sharePercent(today.aiFailed24h, today.aiFinished24h)}%)`
          : 'Semua berjalan lancar'
    },
    {
      href: ROUTES.ADMIN_MONITORING,
      label: 'Kegagalan sistem',
      icon: WarningOctagonIcon,
      tone: today.errors24h > 0 ? 'danger' : 'primary',
      value: formatNumberId(today.errors24h),
      subtext: compareWithBefore(today.errors24h, today.errorsPrevious24h, '24 jam sebelumnya')
    }
  ]
}

export function AdminTodayBand({ today }: { today: MonitoringOverviewDto['today'] }) {
  const cells = buildMetricSpecs(today)
  return (
    <div className="@container">
      <Panel
        variant="muted"
        aria-label="Ringkasan angka platform"
        className="grid grid-cols-1 gap-px bg-border @md:grid-cols-2 @4xl:grid-cols-4"
      >
        {cells.map((cell) => {
          const Icon = cell.icon
          return (
            <Link key={cell.label} href={cell.href} className={CELL_CLASS}>
              <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                <Icon
                  weight="duotone"
                  aria-hidden={true}
                  className={cn(
                    'size-4 shrink-0',
                    cell.tone === 'danger'
                      ? 'text-destructive'
                      : cell.tone === 'amber'
                        ? 'text-amber-600 dark:text-amber-400'
                        : ''
                  )}
                />
                <span className="truncate">{cell.label}</span>
              </span>
              <span
                className={cn(
                  'type-heading type-numeric',
                  cell.tone === 'danger' ? 'text-destructive' : 'text-foreground'
                )}
              >
                {cell.value}
              </span>
              <span className="text-sm text-muted-foreground">{cell.subtext}</span>
            </Link>
          )
        })}
      </Panel>
    </div>
  )
}
