'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Panel } from '@/components/ui/panel'
import { formatDateId, formatNumberId } from '@/shared/format'
import { useAssistantWork } from '../hooks/use-overview'

type Cell = { label: string; value: string; detail: string; href: string }

function SummaryCell({ cell }: { cell: Cell }) {
  return (
    <Link
      href={cell.href}
      className="flex min-w-0 flex-col gap-1 bg-card p-5 transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
    >
      <span className="text-sm font-medium text-muted-foreground">{cell.label}</span>
      <span className="type-heading type-numeric text-foreground">{cell.value}</span>
      <span className="text-sm break-words text-muted-foreground">{cell.detail}</span>
    </Link>
  )
}

export function AssistantSummary({ canAi, canForecast }: { canAi: boolean; canForecast: boolean }) {
  const routes = useDashboardRoutes()
  const { executed, plan } = useAssistantWork(canAi, canForecast)
  const [today] = useState(() => formatDateId(new Date()))
  if (!canAi && !canForecast) return null

  const automatic = (executed.data?.items ?? []).filter(
    (item) => item.decidedBy === null && formatDateId(item.executedAt) === today
  )
  const toBuy = plan.data?.items ?? []
  const menus = plan.data?.menus ?? []
  const portions = menus.reduce((sum, menu) => sum + menu.tomorrowUnits, 0)
  const busiest = [...menus].sort((a, b) => b.tomorrowUnits - a.tomorrowUnits)[0]
  const noSales = plan.data?.hasSalesData === false

  const cells: Cell[] = []
  if (canAi) {
    cells.push({
      label: 'Dikerjakan otomatis hari ini',
      value: executed.data ? formatNumberId(automatic.length) : '…',
      detail: automatic[0]?.title ?? 'Belum ada yang dibuat sendiri',
      href: routes.APPROVAL_HISTORY
    })
  }
  if (canForecast) {
    cells.push(
      {
        label: 'Perlu dibeli',
        value: plan.data ? formatNumberId(toBuy.length) : '…',
        detail: toBuy[0]
          ? `${toBuy[0].name}, paling lambat ${formatDateId(toBuy[0].orderByDate)}`
          : noSales
            ? 'Belum ada data penjualan'
            : 'Stok masih cukup',
        href: routes.PLANNING
      },
      {
        label: 'Perkiraan porsi besok',
        value: !plan.data ? '…' : noSales ? 'Belum ada' : formatNumberId(portions),
        detail: busiest ? `Terbanyak: ${busiest.name}` : 'Muncul setelah ada penjualan',
        href: routes.PLANNING
      }
    )
  }

  const gridCols =
    cells.length === 1
      ? 'grid-cols-1'
      : cells.length === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-3'

  return (
    <section aria-label="Kerja asisten" className="flex flex-col gap-3">
      <h3 className="type-title text-foreground">Kerja asisten</h3>
      <Panel variant="muted" className={`grid gap-px bg-border ${gridCols}`}>
        {cells.map((cell) => (
          <SummaryCell key={cell.label} cell={cell} />
        ))}
      </Panel>
    </section>
  )
}
