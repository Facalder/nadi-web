'use client'

import Link from 'next/link'
import { useState } from 'react'
import { BellIcon } from '@phosphor-icons/react'
import { DataErrorState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import { formatBadgeCount, formatDateTimeId } from '@/shared/format'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'
import { useNotificationMutations, useNotificationsQuery } from '../hooks/use-notifications'
import type { NotificationItem } from '../types'

function NotificationRow({
  item,
  onSelect
}: {
  item: NotificationItem
  onSelect: (item: NotificationItem) => void
}) {
  const unread = item.readAt === null
  const rowClass =
    'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-muted active:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn('mt-1.5 size-2 shrink-0 rounded-full', unread && 'bg-primary')}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn('text-sm text-foreground', unread && 'font-semibold')}>
          {item.title}
          {unread && <span className="sr-only"> (belum dibaca)</span>}
        </span>
        <span className="text-[13px] text-muted-foreground">{item.body}</span>
        <time dateTime={item.createdAt} className="text-xs text-muted-foreground">
          {formatDateTimeId(item.createdAt)}
        </time>
      </span>
    </>
  )
  return (
    <li>
      {item.actionUrl?.startsWith('/') ? (
        <Link href={item.actionUrl} className={rowClass} onClick={() => onSelect(item)}>
          {content}
        </Link>
      ) : (
        <button type="button" className={rowClass} onClick={() => onSelect(item)}>
          {content}
        </button>
      )}
    </li>
  )
}

function NotificationListBody({
  query,
  onSelect
}: {
  query: ReturnType<typeof useNotificationsQuery>
  onSelect: (item: NotificationItem) => void
}) {
  if (query.isPending) {
    return (
      <div role="status" className="flex flex-col gap-2 p-1">
        <span className="sr-only">Memuat notifikasi…</span>
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-12 w-full rounded-lg" />
      </div>
    )
  }
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />
  if (query.data.items.length === 0) {
    return (
      <div className="flex flex-col gap-1 px-2.5 py-6 text-center">
        <p className="text-sm font-medium text-foreground">Belum ada notifikasi</p>
        <p className="text-[13px] text-muted-foreground">
          Pesanan dapur, stok menipis, dan saran yang perlu izin akan muncul di sini.
        </p>
      </div>
    )
  }
  return (
    <ul className="-mx-1 flex max-h-[min(24rem,60dvh)] flex-col gap-0.5 overflow-y-auto overscroll-contain px-1">
      {query.data.items.map((item) => (
        <NotificationRow key={item.id} item={item} onSelect={onSelect} />
      ))}
    </ul>
  )
}

export function NotificationBell({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false)
  const query = useNotificationsQuery(enabled)
  const mutations = useNotificationMutations()
  const unreadCount = query.data?.unreadCount ?? 0

  if (!enabled) return null

  function handleSelect(item: NotificationItem) {
    if (item.readAt === null) mutations.markRead.mutate(item.id)
    if (item.actionUrl) setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative text-muted-foreground hover:text-foreground"
            aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : 'Notifikasi'}
          />
        }
      >
        <BellIcon weight="duotone" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="type-numeric absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[11px] leading-none font-semibold text-primary-foreground"
          >
            {formatBadgeCount(unreadCount)}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(24rem,calc(100vw-2rem))] bg-popover before:hidden"
      >
        <div className="flex min-h-8 items-center justify-between gap-2 px-1">
          <PopoverTitle>Notifikasi</PopoverTitle>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={mutations.markAllRead.isPending}
              onClick={() => mutations.markAllRead.mutate()}
            >
              Tandai semua dibaca
            </Button>
          )}
        </div>
        <NotificationListBody query={query} onSelect={handleSelect} />
        <Link
          href={ROUTES.SETTINGS_ACCOUNT_NOTIFICATIONS}
          onClick={() => setOpen(false)}
          className="rounded-lg px-2.5 py-2 text-sm font-medium text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Atur notifikasi
        </Link>
      </PopoverContent>
    </Popover>
  )
}
