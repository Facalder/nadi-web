'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ClockIcon, SignOutIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import {
  NavHoverDot,
  NavHoverFrame,
  NavHoverMetricGrid,
  type NavHoverMetric
} from '@/components/layout/nav-hover-shell'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { DataEmptyState, DataErrorState } from '@/components/layout/state-views'
import { Button, buttonVariants } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Popover, PopoverContent, PopoverFooter, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { useShiftsQuery } from '@/features/finance'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import { cn } from 'cn'

export { HeaderApprovalsPeek } from '@/components/layout/header-approvals-peek'
export { HeaderRevenuePeek } from '@/components/layout/header-revenue-peek'

function ShiftPreviewBody({
  isPending,
  isError,
  onRetry,
  openedAt,
  openingCashIdr
}: {
  isPending: boolean
  isError: boolean
  onRetry: () => void
  openedAt: string | null
  openingCashIdr: number | null
}) {
  if (isPending) return <Skeleton className="h-14 w-full rounded-lg" />
  if (isError) {
    return <DataErrorState message="Status shift kasir belum bisa dimuat." onRetry={onRetry} />
  }
  if (!openedAt || openingCashIdr === null) {
    return (
      <DataEmptyState
        title="Shift belum dibuka"
        description="Buka shift dulu untuk mulai mencatat transaksi kasir."
        className="p-4"
      />
    )
  }
  const metrics: NavHoverMetric[] = [
    { label: 'Mulai dibuka', value: formatDateTimeId(openedAt), detail: 'Shift aktif' },
    { label: 'Modal awal', value: formatIdr(openingCashIdr), detail: 'Kas laci kasir' }
  ]
  return <NavHoverMetricGrid metrics={metrics} />
}

function ShiftPopoverBody({
  hasOpenShift,
  isPending,
  openedAt,
  openingCashIdr,
  shiftsHref,
  onClose,
  onToggleShift
}: {
  hasOpenShift: boolean | null
  isPending: boolean
  openedAt: string | null
  openingCashIdr: number | null
  shiftsHref: string
  onClose: () => void
  onToggleShift: () => void
}) {
  return (
    <PopoverContent align="end" className="w-80 gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="font-heading text-sm font-semibold text-foreground">Status Shift Kasir</p>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
            <span
              aria-hidden="true"
              className={cn(
                'size-2 shrink-0 rounded-full',
                hasOpenShift ? 'bg-success' : 'bg-muted-foreground/50'
              )}
            />
            <span>{hasOpenShift ? 'Sedang buka' : 'Belum buka'}</span>
          </span>
        </div>
        {isPending ? (
          <Skeleton className="h-12 w-full rounded-lg" />
        ) : openedAt && openingCashIdr !== null ? (
          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            <span>Dibuka {formatDateTimeId(openedAt)}</span>
            <span>
              Modal awal:{' '}
              <strong className="type-numeric font-medium text-foreground">
                {formatIdr(openingCashIdr)}
              </strong>
            </span>
          </div>
        ) : (
          <DataEmptyState
            title="Shift belum dibuka"
            description="Belum ada shift kasir terbuka hari ini."
            className="p-5"
          />
        )}
      </div>
      <PopoverFooter className="flex-wrap justify-between gap-2">
        <Link
          href={shiftsHref}
          onClick={onClose}
          className={cn(buttonVariants({ variant: 'outline' }))}
        >
          Riwayat Shift
        </Link>
        <Button type="button" onClick={onToggleShift}>
          {hasOpenShift ? (
            <SignOutIcon weight="duotone" aria-hidden="true" />
          ) : (
            <ClockIcon weight="duotone" aria-hidden="true" />
          )}
          <span>{hasOpenShift ? 'Tutup Shift' : 'Buka Shift'}</span>
        </Button>
      </PopoverFooter>
    </PopoverContent>
  )
}

export function HeaderShiftPeek({
  hasOpenShift,
  label,
  hideOnSmall
}: {
  hasOpenShift: boolean | null
  label: string
  hideOnSmall: boolean
}) {
  const routes = useDashboardRoutes()
  const { openQuickAction } = useQuickActions()
  const [open, setOpen] = useState(false)
  const [hoverOpen, setHoverOpen] = useState(false)
  const shiftQuery = useShiftsQuery({ status: 'open', limit: 1 }, open || hoverOpen)
  const activeShift = shiftQuery.data?.items[0] ?? null
  const tone = hasOpenShift === null ? 'muted' : hasOpenShift ? 'active' : 'muted'

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setHoverOpen(false)
        setOpen(next)
      }}
    >
      <HoverCard open={open ? false : hoverOpen} onOpenChange={setHoverOpen}>
        <HoverCardTrigger
          delay={250}
          closeDelay={180}
          render={
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  aria-label={`Shift kasir ${label}`}
                  className={cn(
                    'relative size-9 gap-1.5 p-0 font-medium @4xl/header:w-auto @4xl/header:px-2.5',
                    hideOnSmall ? 'hidden @xl/header:inline-flex' : 'hidden @md/header:inline-flex'
                  )}
                />
              }
            >
              <ClockIcon weight="duotone" aria-hidden="true" />
              <NavHoverDot tone={tone} inlineClassName="@4xl/header:static @4xl/header:ring-0" />
              <span className="hidden whitespace-nowrap @4xl/header:inline">{label}</span>
            </PopoverTrigger>
          }
        />
        <NavHoverFrame
          title="Status Shift Kasir"
          subtitle={hasOpenShift ? 'Kasir siap menerima transaksi' : 'Belum ada shift aktif'}
          badge={
            hasOpenShift === null
              ? null
              : hasOpenShift
                ? { tone: 'active', label: 'Sedang buka' }
                : { tone: 'muted', label: 'Belum buka' }
          }
          footer="Klik tombol untuk membuka atau menutup shift"
        >
          <ShiftPreviewBody
            isPending={shiftQuery.isPending}
            isError={shiftQuery.isError}
            onRetry={() => void shiftQuery.refetch()}
            openedAt={activeShift?.openedAt ?? null}
            openingCashIdr={activeShift?.openingCashIdr ?? null}
          />
        </NavHoverFrame>
      </HoverCard>
      <ShiftPopoverBody
        hasOpenShift={hasOpenShift}
        isPending={shiftQuery.isPending}
        openedAt={activeShift?.openedAt ?? null}
        openingCashIdr={activeShift?.openingCashIdr ?? null}
        shiftsHref={routes.SHIFTS}
        onClose={() => setOpen(false)}
        onToggleShift={() => {
          setOpen(false)
          openQuickAction({ kind: hasOpenShift ? 'shift-close' : 'shift-open' })
        }}
      />
    </Popover>
  )
}
