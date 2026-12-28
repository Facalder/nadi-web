'use client'

import Link from 'next/link'
import {
  ArrowsClockwiseIcon,
  ClockIcon,
  PushPinIcon,
  PushPinSlashIcon,
  ReceiptIcon,
  SignOutIcon,
  WalletIcon,
  XIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTransactionsQuery } from '@/features/finance'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import { cn } from 'cn'

function RevenuePanelHeader({
  isFetching,
  pinned,
  onRefresh,
  onTogglePin,
  onClose
}: {
  isFetching: boolean
  pinned?: boolean
  onRefresh: () => void
  onTogglePin?: () => void
  onClose: () => void
}) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
      <div className="min-w-0">
        <h2 className="truncate font-heading text-sm font-bold text-foreground">Omzet Hari Ini</h2>
      </div>
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Muat ulang omzet"
                disabled={isFetching}
                onClick={onRefresh}
              />
            }
          >
            {isFetching ? (
              <Spinner aria-hidden="true" />
            ) : (
              <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
            )}
          </TooltipTrigger>
          <TooltipContent>Muat ulang</TooltipContent>
        </Tooltip>
        {onTogglePin && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Toggle
                  pressed={Boolean(pinned)}
                  onPressedChange={() => onTogglePin()}
                  aria-label={pinned ? 'Lepas sematan panel omzet' : 'Sematkan panel omzet'}
                  className="size-9 px-0"
                />
              }
            >
              {pinned ? (
                <PushPinSlashIcon weight="duotone" aria-hidden="true" />
              ) : (
                <PushPinIcon weight="duotone" aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent>{pinned ? 'Lepas sematan' : 'Sematkan panel'}</TooltipContent>
          </Tooltip>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Tutup panel omzet"
          onClick={onClose}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

function RevenueShiftStrip({ hasOpenShift }: { hasOpenShift: boolean | null }) {
  const { openQuickAction } = useQuickActions()
  return (
    <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
        <span
          aria-hidden="true"
          className={cn(
            'size-2 shrink-0 rounded-full',
            hasOpenShift ? 'bg-success' : 'bg-muted-foreground/50'
          )}
        />
        <span>{hasOpenShift ? 'Shift kasir buka' : 'Shift kasir tutup'}</span>
      </span>
      <Button
        type="button"
        variant="outline"
        onClick={() => openQuickAction({ kind: hasOpenShift ? 'shift-close' : 'shift-open' })}
        className="gap-1.5"
      >
        {hasOpenShift ? (
          <SignOutIcon weight="duotone" aria-hidden="true" />
        ) : (
          <ClockIcon weight="duotone" aria-hidden="true" />
        )}
        <span>{hasOpenShift ? 'Tutup Shift' : 'Buka Shift'}</span>
      </Button>
    </div>
  )
}

export function RevenuePanel({
  status,
  pinned,
  onTogglePin,
  onClose
}: {
  status: HeaderStatus
  pinned?: boolean
  onTogglePin?: () => void
  onClose: () => void
}) {
  const routes = useDashboardRoutes()
  const txQuery = useTransactionsQuery({ limit: 15 }, status.canReadRevenue)
  const revenueText = status.revenueIdr === null ? '…' : formatIdr(status.revenueIdr)
  const recentTx = txQuery.data?.items ?? []

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <RevenuePanelHeader
        isFetching={txQuery.isFetching}
        pinned={pinned}
        onRefresh={() => {
          status.retryToday()
          void txQuery.refetch()
        }}
        onTogglePin={onTogglePin}
        onClose={onClose}
      />
      <div className="shrink-0 border-b border-border bg-card/50 px-4 py-4">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <WalletIcon weight="duotone" className="size-4" aria-hidden="true" />
          <span>Omzet bersih hari ini</span>
        </div>
        <p className="type-heading type-numeric mt-1 text-foreground">{revenueText}</p>
        {status.canReadShift && <RevenueShiftStrip hasOpenShift={status.hasOpenShift} />}
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-3 scroll-contain">
        <p className="px-1 pb-2 text-xs font-medium text-muted-foreground">Transaksi terakhir</p>
        {txQuery.isPending ? (
          <DataLoadingState rows={3} />
        ) : txQuery.isError ? (
          <DataErrorState onRetry={() => void txQuery.refetch()} />
        ) : recentTx.length === 0 ? (
          <DataEmptyState
            title="Belum ada transaksi"
            description="Transaksi yang dicatat di Kasir akan tampil otomatis di sini."
            className="py-10"
          />
        ) : (
          <Card className="block gap-0 overflow-hidden rounded-xl p-0">
            <ul className="flex flex-col divide-y divide-border">
              {recentTx.map((tx) => (
                <li
                  key={tx.id}
                  className="list-item-enter flex items-center justify-between gap-2 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {tx.receiptNo}
                      {tx.customerName ? ` · ${tx.customerName}` : ''}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTimeId(tx.transactedAt)}
                    </p>
                  </div>
                  <span className="type-numeric shrink-0 text-sm font-semibold text-foreground">
                    {formatIdr(tx.totalIdr)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      <div className="relative z-10 shrink-0 border-t border-border bg-[var(--surface-footer)] p-2">
        <Link
          href={status.revenueHref || routes.TRANSACTIONS}
          onClick={() => {
            if (!pinned) onClose()
          }}
          className={cn(
            buttonVariants({ variant: 'ghost' }),
            'w-full justify-start gap-2 text-muted-foreground hover:text-foreground'
          )}
        >
          <ReceiptIcon weight="duotone" aria-hidden="true" />
          <span>Semua transaksi</span>
        </Link>
      </div>
    </div>
  )
}

export function RevenueSheet({
  status,
  open,
  onOpenChange,
  pinned,
  onTogglePin
}: {
  status: HeaderStatus
  open: boolean
  onOpenChange: (open: boolean) => void
  pinned?: boolean
  onTogglePin?: () => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" showCloseButton={false} className="gap-0 p-0">
        <SheetTitle className="sr-only">Omzet Hari Ini</SheetTitle>
        <RevenuePanel
          status={status}
          pinned={pinned}
          onTogglePin={onTogglePin}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  )
}
