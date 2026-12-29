'use client'

import Link from 'next/link'
import {
  CaretRightIcon,
  CheckCircleIcon,
  CookingPotIcon,
  FileArrowUpIcon,
  PackageIcon,
  ShieldWarningIcon
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { NotificationCategory } from '@/shared/enums'
import { formatDateTimeId } from '@/shared/format'
import { isSafeInternalActionUrl } from '@/shared/media-notification-schemas'
import { cn } from 'cn'
import type { NotificationItem } from '../types'

export const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  pos_kitchen: 'Dapur',
  ai_approval: 'Asisten',
  stock_alert: 'Stok',
  import: 'Impor',
  system: 'Sistem',
  product_update: 'Kabar Nadi'
}

const timeOnlyFormatter = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit'
})

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function formatRelativeNotificationTime(iso: string, nowMs: number): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const diffSec = Math.floor((nowMs - date.getTime()) / 1000)
  if (diffSec < 60) return 'Baru saja'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin} mnt lalu`
  const now = new Date(nowMs)
  if (isSameCalendarDay(date, now)) {
    const diffHours = Math.floor(diffMin / 60)
    return `${diffHours} jam lalu`
  }
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (isSameCalendarDay(date, yesterday)) {
    return `Kemarin, ${timeOnlyFormatter.format(date)}`
  }
  return formatDateTimeId(iso)
}

export function groupNotificationsByRecency(
  items: readonly NotificationItem[],
  nowMs: number
): ReadonlyArray<{ label: string; items: readonly NotificationItem[] }> {
  const now = new Date(nowMs)
  const today: NotificationItem[] = []
  const earlier: NotificationItem[] = []
  for (const item of items) {
    const parsed = new Date(item.createdAt)
    if (!Number.isNaN(parsed.getTime()) && isSameCalendarDay(parsed, now)) {
      today.push(item)
    } else {
      earlier.push(item)
    }
  }
  const groups: Array<{ label: string; items: readonly NotificationItem[] }> = []
  if (today.length > 0) groups.push({ label: 'Hari ini', items: today })
  if (earlier.length > 0) groups.push({ label: 'Sebelumnya', items: earlier })
  return groups
}

function CategoryGlyph({
  category,
  severity,
  unread
}: {
  category: NotificationCategory
  severity: NotificationItem['severity']
  unread: boolean
}) {
  const tone =
    severity === 'critical'
      ? 'text-destructive'
      : severity === 'warning'
        ? 'text-amber-600 dark:text-amber-400'
        : unread
          ? undefined
          : 'opacity-70'
  const cls = cn('mt-0.5 size-4 shrink-0', tone)
  if (category === 'pos_kitchen')
    return <CookingPotIcon weight="duotone" className={cls} aria-hidden="true" />
  if (category === 'ai_approval')
    return <CheckCircleIcon weight="duotone" className={cls} aria-hidden="true" />
  if (category === 'stock_alert')
    return <PackageIcon weight="duotone" className={cls} aria-hidden="true" />
  if (category === 'import')
    return <FileArrowUpIcon weight="duotone" className={cls} aria-hidden="true" />
  return <ShieldWarningIcon weight="duotone" className={cls} aria-hidden="true" />
}

export function NotificationRow({
  item,
  nowMs,
  onSelect,
  onMarkRead
}: {
  item: NotificationItem
  nowMs: number
  onSelect: (item: NotificationItem) => void
  onMarkRead: (id: string) => void
}) {
  const unread = item.readAt === null
  const needsApproval = unread && item.requiresAction
  const hasLink = isSafeInternalActionUrl(item.actionUrl)

  const triggerClass = cn(
    'group/notif flex min-w-0 flex-1 items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none',
    unread ? 'bg-secondary/70 hover:bg-secondary' : 'hover:bg-secondary/60'
  )

  const body = (
    <>
      <span className="flex shrink-0 items-center pt-0.5">
        <CategoryGlyph category={item.category} severity={item.severity} unread={unread} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            'text-sm leading-snug',
            unread ? 'font-semibold text-foreground' : 'font-normal text-muted-foreground'
          )}
        >
          {item.title}
          {unread && <span className="sr-only"> (belum dibaca)</span>}
        </span>
        <span
          className={cn(
            'line-clamp-2 text-[13px] leading-snug',
            unread ? 'text-foreground/75' : 'text-muted-foreground/75'
          )}
        >
          {item.body}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
          {needsApproval && (
            <>
              <span className="font-medium text-foreground">Perlu keputusan</span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>{CATEGORY_LABELS[item.category]}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={item.createdAt}>
            {formatRelativeNotificationTime(item.createdAt, nowMs)}
          </time>
        </span>
      </span>
      {hasLink && (
        <CaretRightIcon
          weight="duotone"
          aria-hidden="true"
          className="mt-1 size-3.5 shrink-0 transition-transform duration-150 group-hover/notif:translate-x-0.5"
        />
      )}
    </>
  )

  return (
    <li className="list-item-enter flex items-start gap-1">
      {hasLink && item.actionUrl ? (
        <Link href={item.actionUrl} className={triggerClass} onClick={() => onSelect(item)}>
          {body}
        </Link>
      ) : (
        <Button
          variant="ghost"
          type="button"
          className={cn(
            'h-auto shrink items-start justify-start gap-2.5 p-0 font-normal whitespace-normal',
            triggerClass
          )}
          onClick={() => onSelect(item)}
        >
          {body}
        </Button>
      )}
      {unread && !item.requiresAction && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Tandai dibaca: ${item.title}`}
                onClick={() => onMarkRead(item.id)}
                className="mt-1 shrink-0 text-muted-foreground"
              />
            }
          >
            <CheckCircleIcon weight="duotone" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Tandai dibaca</TooltipContent>
        </Tooltip>
      )}
    </li>
  )
}

export function NotificationSkeletonList() {
  return (
    <div role="status" className="flex flex-col gap-2 px-3 py-2">
      <span className="sr-only">Memuat notifikasi…</span>
      {[0, 1, 2].map((index) => (
        <div key={index} className="flex items-start gap-2.5 py-2">
          <Skeleton className="mt-0.5 size-4 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-2/3 rounded-md" />
            <Skeleton className="h-3.5 w-full rounded-md" />
            <Skeleton className="h-3 w-1/3 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  )
}
