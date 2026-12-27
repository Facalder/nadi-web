'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CheckCircleIcon, ClockIcon, SignOutIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { useQuickActions } from '@/components/layout/quick-action-context'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { useDecideProposalMutation, useProposalsQuery } from '@/features/approvals'
import { useShiftsQuery, useTransactionsQuery } from '@/features/finance'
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
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className={cn(
              'gap-2 px-3 font-medium',
              hideOnSmall && 'hidden @4xl/header:inline-flex'
            )}
          />
        }
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-2 shrink-0 rounded-full',
            hasOpenShift ? 'bg-emerald-600' : 'bg-muted-foreground/50'
          )}
        />
        <span className="whitespace-nowrap">{label}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-4">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-heading text-sm font-semibold text-foreground">Status Shift Kasir</p>
            <Badge variant={hasOpenShift ? 'default' : 'secondary'}>
              {hasOpenShift ? 'Sedang buka' : 'Belum buka'}
            </Badge>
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
            <p className="text-sm text-muted-foreground">Belum ada shift kasir terbuka hari ini.</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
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
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function HeaderRevenuePeek({ status }: { status: HeaderStatus }) {
  const routes = useDashboardRoutes()
  const [open, setOpen] = useState(false)
  const txQuery = useTransactionsQuery({ limit: 3 }, open && status.canReadRevenue)
  const revenueText = status.revenueIdr === null ? '…' : formatIdr(status.revenueIdr)
  const recentTx = txQuery.data?.items ?? []

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            aria-label={`Omzet hari ini ${revenueText}`}
            className="hidden gap-1.5 px-3 font-medium @md/header:inline-flex"
          />
        }
      >
        <span className="text-muted-foreground">
          Omzet<span className="hidden @7xl/header:inline"> hari ini</span>
        </span>
        <span className="type-numeric whitespace-nowrap @2xl/header:hidden">
          {status.revenueIdr === null ? '…' : formatIdrCompact(status.revenueIdr)}
        </span>
        <span className="type-numeric hidden whitespace-nowrap @2xl/header:inline">
          {revenueText}
        </span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-4">
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Omzet bersih hari ini</p>
            <p className="type-heading type-numeric text-foreground">{revenueText}</p>
          </div>
          <div className="flex flex-col gap-2 border-t border-border pt-2.5">
            <p className="text-xs font-medium text-muted-foreground">Transaksi terakhir</p>
            {txQuery.isPending ? (
              <Skeleton className="h-14 w-full rounded-lg" />
            ) : recentTx.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada transaksi tercatat.</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {recentTx.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate text-foreground">
                      {tx.receiptNo}
                      {tx.customerName ? ` · ${tx.customerName}` : ''}
                    </span>
                    <span className="type-numeric shrink-0 font-medium text-foreground">
                      {formatIdr(tx.totalIdr)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex justify-end border-t border-border pt-3">
            <Link
              href={status.revenueHref || routes.TRANSACTIONS}
              onClick={() => setOpen(false)}
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              Lihat semua Transaksi
            </Link>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export function HeaderApprovalsPeek({ count }: { count: number }) {
  const routes = useDashboardRoutes()
  const { openQuickAction } = useQuickActions()
  const [open, setOpen] = useState(false)
  const proposalsQuery = useProposalsQuery({ status: 'pending_approval', limit: 3 }, open)
  const decideMutation = useDecideProposalMutation()
  const items = proposalsQuery.data?.items ?? []

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            aria-label={`Perlu Keputusan (${formatBadgeCount(count)})`}
            className="hidden gap-1.5 px-2.5 @4xl/header:inline-flex @6xl/header:px-3"
          />
        }
      >
        <CheckCircleIcon weight="duotone" aria-hidden="true" />
        <span className="hidden @6xl/header:inline">Perlu Keputusan</span>
        <Badge variant="default" className="type-numeric h-5 min-w-5 px-1.5">
          {formatBadgeCount(count)}
        </Badge>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-88 p-4">
        <div className="flex flex-col gap-3">
          <p className="font-heading text-sm font-semibold text-foreground">
            Saran menunggu keputusanmu
          </p>
          {proposalsQuery.isPending ? (
            <Skeleton className="h-20 w-full rounded-lg" />
          ) : items.length === 0 ? (
            <p className="text-sm text-muted-foreground">Semua saran sudah ditangani.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{item.title}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {item.rationaleSummary}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={decideMutation.isPending}
                    onClick={() => {
                      setOpen(false)
                      openQuickAction({ kind: 'approval-review', proposalId: item.id })
                    }}
                  >
                    Tinjau
                  </Button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end border-t border-border pt-3">
            <Link
              href={routes.APPROVALS}
              onClick={() => setOpen(false)}
              className={cn(buttonVariants({ variant: 'outline' }))}
            >
              Lihat semua keputusan
            </Link>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
