'use client'

import Link from 'next/link'
import { useState, type ComponentType } from 'react'
import { ChartLineUpIcon, ListChecksIcon, ShoppingCartIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Card } from '@/components/ui/card'
import { formatDateId, formatNumberId } from '@/shared/format'
import { useAssistantWork } from '../hooks/use-overview'

type SummaryIcon = ComponentType<{
  weight?: 'duotone'
  className?: string
  'aria-hidden'?: boolean
}>
type Cell = { label: string; value: string; detail: string; href: string; icon: SummaryIcon }

function SummaryRow({ cell }: { cell: Cell }) {
  const Icon = cell.icon
  return (
    <Link
      href={cell.href}
      className="flex items-start justify-between gap-3 p-4 transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-secondary"
        >
          <Icon weight="duotone" aria-hidden={true} className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">{cell.label}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{cell.detail}</p>
        </div>
      </div>
      <span className="type-title type-numeric shrink-0 text-foreground">{cell.value}</span>
    </Link>
  )
}

export function AssistantSummary({ canAi, canForecast }: { canAi: boolean; canForecast: boolean }) {
  const routes = useDashboardRoutes()
  const { executed, plan } = useAssistantWork(canAi, canForecast)
  const [today] = useState(() => formatDateId(new Date()))
  if (!canAi && !canForecast) return null

  const executedToday = (executed.data?.items ?? []).filter(
    (item) => formatDateId(item.executedAt) === today
  )
  const automatic = executedToday.filter((item) => item.decidedBy === null)
  const manualTodayCount = executedToday.length - automatic.length
  const toBuy = plan.data?.items ?? []
  const menus = plan.data?.menus ?? []
  const portions = menus.reduce((sum, menu) => sum + menu.tomorrowUnits, 0)
  const busiest = [...menus].sort((a, b) => b.tomorrowUnits - a.tomorrowUnits)[0]
  const noSales = plan.data?.hasSalesData === false

  const cells: Cell[] = []
  if (canAi) {
    cells.push({
      label: 'Otomatis hari ini',
      value: executed.data ? formatNumberId(automatic.length) : '…',
      detail:
        automatic[0]?.title ??
        (manualTodayCount > 0
          ? `${formatNumberId(manualTodayCount)} disetujui manual hari ini`
          : 'Belum ada tugas otomatis'),
      href: routes.APPROVAL_HISTORY,
      icon: ListChecksIcon
    })
  }
  if (canForecast) {
    cells.push(
      {
        label: 'Perlu dibeli',
        value: plan.data ? formatNumberId(toBuy.length) : '…',
        detail: toBuy[0]
          ? `${toBuy[0].name} · maks ${formatDateId(toBuy[0].orderByDate)}`
          : noSales
            ? 'Belum ada data penjualan'
            : 'Stok masih cukup',
        href: routes.PLANNING,
        icon: ShoppingCartIcon
      },
      {
        label: 'Perkiraan besok',
        value: !plan.data ? '…' : noSales ? '–' : `${formatNumberId(portions)} porsi`,
        detail: busiest ? `Terbanyak: ${busiest.name}` : 'Muncul setelah ada penjualan',
        href: routes.PLANNING,
        icon: ChartLineUpIcon
      }
    )
  }

  return (
    <section aria-label="Kerja asisten" className="flex min-w-0 flex-col gap-3">
      <div className="flex min-h-9 items-center">
        <h3 className="type-title text-foreground">Kerja asisten</h3>
      </div>
      <Card className="block gap-0 overflow-hidden rounded-2xl p-0">
        <div className="flex flex-col divide-y divide-border">
          {cells.map((cell) => (
            <SummaryRow key={cell.label} cell={cell} />
          ))}
        </div>
      </Card>
    </section>
  )
}
