'use client'

import { useState } from 'react'
import { WalletIcon } from '@phosphor-icons/react'
import { PiePlot } from '@/components/layout/chart-lazy'
import type { PieDatum } from '@/components/layout/chart-pie'
import { chartBarClassAt, chartColorAt } from '@/components/layout/chart-series'
import {
  NavHoverDot,
  NavHoverFrame,
  NavHoverMetricGrid,
  type NavHoverMetric
} from '@/components/layout/nav-hover-shell'
import { DataEmptyState, DataErrorState } from '@/components/layout/state-views'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Skeleton } from '@/components/ui/skeleton'
import { useSalesInsightsPreviewQuery } from '@/features/overview'
import { formatDateId, formatIdr, formatIdrCompact, formatNumberId } from '@/shared/format'

function buildTopMenuSlices(
  topMenus: ReadonlyArray<{ productId: string; name: string; revenueIdr: number }>
): { items: PieDatum[]; totalIdr: number } {
  const positive = topMenus
    .filter((menu) => menu.revenueIdr > 0)
    .sort((a, b) => b.revenueIdr - a.revenueIdr)
  const limited =
    positive.length > 5
      ? [
          ...positive.slice(0, 4),
          {
            productId: 'other',
            name: 'Lainnya',
            revenueIdr: positive.slice(4).reduce((sum, menu) => sum + menu.revenueIdr, 0)
          }
        ]
      : positive
  const totalIdr = limited.reduce((sum, menu) => sum + menu.revenueIdr, 0)
  return {
    totalIdr,
    items: limited.map((menu, index) => ({
      id: menu.productId,
      label: menu.name,
      value: menu.revenueIdr,
      valueText: formatIdrCompact(menu.revenueIdr),
      color: chartColorAt(index),
      barClassName: chartBarClassAt(index)
    }))
  }
}

export function HeaderRevenuePeek({
  status,
  open = false,
  onToggle
}: {
  status: HeaderStatus
  open?: boolean
  onToggle?: () => void
}) {
  const [hoverOpen, setHoverOpen] = useState(false)
  const insightsQuery = useSalesInsightsPreviewQuery(7, hoverOpen && !open)
  const revenueText = status.revenueIdr === null ? '…' : formatIdr(status.revenueIdr)
  const hasSales = (status.transactionCount ?? 0) > 0 || (status.revenueIdr ?? 0) > 0
  const dotTone = status.revenueIdr === null ? 'muted' : hasSales ? 'active' : 'muted'
  const pie = insightsQuery.data ? buildTopMenuSlices(insightsQuery.data.topMenus) : null
  const metrics: NavHoverMetric[] = [
    {
      label: 'Omzet hari ini',
      value: status.revenueIdr === null ? '…' : formatIdr(status.revenueIdr),
      detail: hasSales ? 'Penjualan tercatat' : 'Belum ada transaksi'
    },
    {
      label: 'Transaksi',
      value: status.transactionCount === null ? '…' : formatNumberId(status.transactionCount),
      detail: 'Hari ini'
    },
    {
      label: 'Stok menipis',
      value: status.lowStockCount === null ? '…' : formatNumberId(status.lowStockCount),
      detail: (status.lowStockCount ?? 0) > 0 ? 'Perlu diisi ulang' : 'Stok aman',
      tone: (status.lowStockCount ?? 0) > 0 ? 'warn' : 'default'
    },
    {
      label: '7 hari terakhir',
      value: insightsQuery.isPending
        ? '…'
        : insightsQuery.data
          ? formatIdrCompact(insightsQuery.data.lastSevenDaysRevenueIdr)
          : 'Belum ada',
      detail: 'Total omzet'
    }
  ]

  return (
    <HoverCard open={open ? false : hoverOpen} onOpenChange={setHoverOpen}>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            type="button"
            variant={open ? 'secondary' : 'outline'}
            aria-label={`Omzet hari ini ${revenueText}`}
            onClick={() => {
              setHoverOpen(false)
              onToggle?.()
            }}
            className="relative hidden gap-1.5 px-2.5 font-medium @2xl/header:inline-flex"
          />
        }
      >
        <WalletIcon weight="duotone" aria-hidden="true" />
        <NavHoverDot tone={dotTone} inlineClassName="@2xl/header:static @2xl/header:ring-0" />
        <span className="type-numeric whitespace-nowrap @4xl/header:hidden">
          {status.revenueIdr === null ? '…' : formatIdrCompact(status.revenueIdr)}
        </span>
        <span className="type-numeric hidden whitespace-nowrap @4xl/header:inline">
          {revenueText}
        </span>
      </HoverCardTrigger>
      <NavHoverFrame
        wide
        title="Omzet Hari Ini"
        subtitle={
          status.businessDate
            ? `Ringkasan penjualan ${formatDateId(status.businessDate)}`
            : 'Ringkasan penjualan toko hari ini'
        }
        badge={
          status.revenueIdr === null
            ? null
            : hasSales
              ? { tone: 'active', label: 'Ada penjualan' }
              : { tone: 'muted', label: 'Belum ada' }
        }
        footer="Menu terlaris 7 hari · Klik tombol untuk panel omzet lengkap"
      >
        <NavHoverMetricGrid metrics={metrics} />
        <div className="flex flex-col gap-2">
          <span className="font-heading text-sm font-semibold text-foreground">
            Menu terlaris 7 hari
          </span>
          {insightsQuery.isPending ? (
            <Skeleton className="h-44 w-full rounded-xl" />
          ) : insightsQuery.isError || !pie ? (
            <DataErrorState
              message="Rincian menu terlaris belum bisa dimuat."
              onRetry={() => void insightsQuery.refetch()}
            />
          ) : pie.items.length === 0 ? (
            <DataEmptyState
              title="Belum ada penjualan 7 hari"
              description="Proporsi menu terlaris tampil setelah ada transaksi selesai."
              className="p-4"
            />
          ) : (
            <PiePlot
              ariaLabel="Proporsi omzet menu terlaris 7 hari terakhir"
              items={pie.items}
              totalLabel="Total 7 hari"
              totalValue={formatIdrCompact(pie.totalIdr)}
            />
          )}
        </div>
      </NavHoverFrame>
    </HoverCard>
  )
}
