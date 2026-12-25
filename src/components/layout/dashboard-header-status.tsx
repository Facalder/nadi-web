'use client'

import Link from 'next/link'
import { ArrowClockwiseIcon } from '@phosphor-icons/react'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Button, buttonVariants } from '@/components/ui/button'
import { formatIdr, formatIdrCompact } from '@/shared/format'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'

export function getShiftLabel(hasOpenShift: boolean | null): string {
  if (hasOpenShift === null) return 'Shift …'
  return hasOpenShift ? 'Shift buka' : 'Shift tutup'
}

export function HeaderTodayStatus({ status }: { status: HeaderStatus }) {
  if (!status.canReadRevenue && !status.canReadShift) return null
  if (status.todayFailed) {
    return (
      <Button
        type="button"
        variant="outline"
        disabled={status.todayRetrying}
        onClick={status.retryToday}
        aria-label="Data hari ini belum termuat. Muat ulang"
        title="Data hari ini belum termuat. Klik untuk memuat ulang."
      >
        <ArrowClockwiseIcon
          className={cn(status.todayRetrying && 'animate-spin')}
          aria-hidden="true"
        />
        <span>Belum termuat</span>
      </Button>
    )
  }
  const revenueText = status.revenueIdr === null ? '…' : formatIdr(status.revenueIdr)
  return (
    <>
      {status.canReadShift && (
        <Link
          href={ROUTES.SHIFTS}
          title="Buka Riwayat Shift"
          className={cn(
            buttonVariants({ variant: 'ghost' }),
            'gap-2 px-2.5 font-medium',
            status.canReadRevenue && 'hidden @4xl/header:inline-flex'
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'size-2 shrink-0 rounded-full',
              status.hasOpenShift ? 'bg-emerald-600' : 'bg-muted-foreground/50'
            )}
          />
          <span className="whitespace-nowrap">{getShiftLabel(status.hasOpenShift)}</span>
        </Link>
      )}
      {status.canReadRevenue && (
        <Link
          href={status.revenueHref}
          aria-label={`Omzet hari ini ${revenueText}`}
          title={`Omzet hari ini ${revenueText}`}
          className={cn(
            buttonVariants({ variant: 'secondary' }),
            'hidden gap-1.5 px-3 font-medium @[22rem]/header:inline-flex'
          )}
        >
          <span className="text-muted-foreground">
            Omzet<span className="hidden @5xl/header:inline"> hari ini</span>
          </span>
          <span className="type-numeric whitespace-nowrap @2xl/header:hidden">
            {status.revenueIdr === null ? '…' : formatIdrCompact(status.revenueIdr)}
          </span>
          <span className="type-numeric hidden whitespace-nowrap @2xl/header:inline">
            {revenueText}
          </span>
        </Link>
      )}
    </>
  )
}
