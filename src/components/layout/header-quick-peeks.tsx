'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CheckCircleIcon, ClockIcon, SignOutIcon, WalletIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { DataEmptyState } from '@/components/layout/state-views'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverFooter, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useShiftsQuery } from '@/features/finance'
import { formatBadgeCount, formatDateTimeId, formatIdr, formatIdrCompact } from '@/shared/format'
import { cn } from 'cn'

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
  const shiftQuery = useShiftsQuery({ status: 'open', limit: 1 }, open)
  const activeShift = shiftQuery.data?.items[0] ?? null

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger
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
              <span
                aria-hidden="true"
                className={cn(
                  'absolute top-1.5 right-1.5 size-2 shrink-0 rounded-full ring-2 ring-background @4xl/header:static @4xl/header:ring-0',
                  hasOpenShift ? 'bg-success' : 'bg-muted-foreground/50'
                )}
              />
              <span className="hidden whitespace-nowrap @4xl/header:inline">{label}</span>
            </PopoverTrigger>
          }
        />
        <TooltipContent>Shift kasir: {label.toLowerCase()}</TooltipContent>
      </Tooltip>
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
          {shiftQuery.isPending ? (
            <Skeleton className="h-12 w-full rounded-lg" />
          ) : activeShift ? (
            <div className="flex flex-col gap-1 text-sm text-muted-foreground">
              <span>Dibuka {formatDateTimeId(activeShift.openedAt)}</span>
              <span>
                Modal awal:{' '}
                <strong className="type-numeric font-medium text-foreground">
                  {formatIdr(activeShift.openingCashIdr)}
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
            href={routes.SHIFTS}
            onClick={() => setOpen(false)}
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            Riwayat Shift
          </Link>
          <Button
            type="button"
            onClick={() => {
              setOpen(false)
              openQuickAction({ kind: hasOpenShift ? 'shift-close' : 'shift-open' })
            }}
          >
            {hasOpenShift ? (
              <SignOutIcon weight="duotone" aria-hidden="true" />
            ) : (
              <ClockIcon weight="duotone" aria-hidden="true" />
            )}
            <span>{hasOpenShift ? 'Tutup Shift' : 'Buka Shift'}</span>
          </Button>
        </PopoverFooter>
      </PopoverContent>
    </Popover>
  )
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
  const revenueText = status.revenueIdr === null ? '…' : formatIdr(status.revenueIdr)

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant={open ? 'secondary' : 'outline'}
            aria-label={`Omzet hari ini ${revenueText}`}
            onClick={onToggle}
            className="hidden gap-1.5 px-2.5 font-medium @2xl/header:inline-flex"
          />
        }
      >
        <WalletIcon weight="duotone" aria-hidden="true" />
        <span className="type-numeric whitespace-nowrap @4xl/header:hidden">
          {status.revenueIdr === null ? '…' : formatIdrCompact(status.revenueIdr)}
        </span>
        <span className="type-numeric hidden whitespace-nowrap @4xl/header:inline">
          {revenueText}
        </span>
      </TooltipTrigger>
      <TooltipContent>Omzet hari ini</TooltipContent>
    </Tooltip>
  )
}

export function HeaderApprovalsPeek({
  count,
  open = false,
  onToggle
}: {
  count: number
  open?: boolean
  onToggle?: () => void
}) {
  const label = count > 0 ? `Perlu Keputusan (${formatBadgeCount(count)})` : 'Perlu Keputusan'
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant={open ? 'secondary' : 'outline'}
            size="icon"
            aria-label={label}
            onClick={onToggle}
            className="relative hidden @lg/header:inline-flex"
          />
        }
      >
        <CheckCircleIcon weight="duotone" aria-hidden="true" />
        {count > 0 && (
          <Badge
            variant="accent"
            aria-hidden="true"
            className="type-numeric absolute -top-1 -right-1 h-4.5 min-w-4.5 px-1 text-xs leading-none font-semibold ring-2 ring-background"
          >
            {formatBadgeCount(count)}
          </Badge>
        )}
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
