'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { BellIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataErrorState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/components/ui/popover'
import { Skeleton } from '@/components/ui/skeleton'
import type { NotificationCategory } from '@/shared/enums'
import { formatBadgeCount, formatDateTimeId } from '@/shared/format'
import { isSafeInternalActionUrl } from '@/shared/media-notification-schemas'
import { cn } from 'cn'
import {
  useAutoReadVisitedNotifications,
  useNotificationMutations,
  useNotificationsQuery
} from '../hooks/use-notifications'
import { useNotificationSync, useNotificationToasts } from '../hooks/use-notification-sync'
import type { NotificationItem } from '../types'
import { ALL_NOTIFICATION_CATEGORY, NotificationFiltersBar } from './notification-filters-bar'

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  pos_kitchen: 'Dapur',
  ai_approval: 'Asisten',
  stock_alert: 'Stok',
  import: 'Impor',
  system: 'Sistem'
}

function NotificationRow({
  item,
  onSelect
}: {
  item: NotificationItem
  onSelect: (item: NotificationItem) => void
}) {
  const unread = item.readAt === null
  const needsApproval = unread && item.requiresAction
  const rowClass =
    'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 hover:bg-muted active:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none'
  const dotClass =
    item.severity === 'critical'
      ? 'bg-destructive'
      : item.severity === 'warning'
        ? 'bg-warning'
        : 'bg-primary'
  const content = (
    <>
      <span
        aria-hidden="true"
        className={cn('mt-1.5 size-2 shrink-0 rounded-full', unread && dotClass)}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className={cn('text-sm text-foreground', unread && 'font-semibold')}>
            {item.title}
            {unread && <span className="sr-only"> (belum dibaca)</span>}
          </span>
          <Badge variant={needsApproval ? 'default' : 'secondary'} className="shrink-0 text-[11px]">
            {needsApproval ? 'Perlu keputusan' : CATEGORY_LABELS[item.category]}
          </Badge>
        </span>
        <span className="text-[13px] text-muted-foreground">{item.body}</span>
        <time dateTime={item.createdAt} className="text-xs text-muted-foreground">
          {formatDateTimeId(item.createdAt)}
        </time>
      </span>
    </>
  )
  return (
    <li className="list-item-enter">
      {isSafeInternalActionUrl(item.actionUrl) ? (
        <Link href={item.actionUrl} className={rowClass} onClick={() => onSelect(item)}>
          {content}
        </Link>
      ) : (
        <Button
          variant="ghost"
          type="button"
          className={cn(
            'h-auto shrink items-start justify-start gap-0 p-0 font-normal whitespace-normal',
            rowClass
          )}
          onClick={() => onSelect(item)}
        >
          {content}
        </Button>
      )}
    </li>
  )
}

function NotificationListBody({
  query,
  hasActiveFilter,
  onSelect,
  onLoadMore
}: {
  query: ReturnType<typeof useNotificationsQuery>
  hasActiveFilter: boolean
  onSelect: (item: NotificationItem) => void
  onLoadMore: () => void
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
        <p className="text-sm font-medium text-foreground">
          {hasActiveFilter ? 'Tidak ada notifikasi yang cocok' : 'Belum ada notifikasi'}
        </p>
        <p className="text-[13px] text-muted-foreground">
          {hasActiveFilter
            ? 'Coba ubah kata kunci atau filter kategori.'
            : 'Pesanan dapur, stok menipis, impor, dan saran asisten akan muncul di sini.'}
        </p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1.5">
      <ul className="-mx-1 flex max-h-[min(22rem,55dvh)] flex-col gap-0.5 overflow-y-auto overscroll-contain px-1">
        {query.data.items.map((item) => (
          <NotificationRow key={item.id} item={item} onSelect={onSelect} />
        ))}
      </ul>
      {query.data.hasMore && (
        <Button type="button" variant="outline" onClick={onLoadMore} className="w-full">
          Muat lebih banyak
        </Button>
      )}
    </div>
  )
}

function useBellFilters() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [category, setCategory] = useState<string>(ALL_NOTIFICATION_CATEGORY)
  const [limit, setLimit] = useState(20)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  return {
    hasActiveFilter:
      unreadOnly || category !== ALL_NOTIFICATION_CATEGORY || debouncedSearch.length > 0,
    query: {
      unreadOnly: unreadOnly || undefined,
      category:
        category === ALL_NOTIFICATION_CATEGORY ? undefined : (category as NotificationCategory),
      q: debouncedSearch || undefined,
      limit
    },
    bar: {
      searchInput,
      onSearchChange: setSearchInput,
      category,
      onCategoryChange: (value: string) => {
        setCategory(value)
        setLimit(20)
      },
      unreadOnly,
      onUnreadChange: (pressed: boolean) => {
        setUnreadOnly(pressed)
        setLimit(20)
      }
    },
    loadMore: () => setLimit((prev) => Math.min(prev + 20, 50))
  }
}

export function NotificationBell({ workspaceId }: { workspaceId: string | undefined }) {
  const enabled = Boolean(workspaceId)
  const pathname = usePathname()
  const routes = useDashboardRoutes()
  const [open, setOpen] = useState(false)
  const filters = useBellFilters()

  useNotificationSync(workspaceId)

  const badgeQuery = useNotificationsQuery(workspaceId)
  useNotificationToasts(
    workspaceId,
    badgeQuery.isPlaceholderData ? undefined : badgeQuery.data?.items
  )
  const needsList = filters.hasActiveFilter || filters.query.limit > 20
  const listQuery = useNotificationsQuery(workspaceId, open && needsList, filters.query)
  const activeQuery = needsList ? listQuery : badgeQuery
  const mutations = useNotificationMutations()
  const unreadCount = badgeQuery.data?.unreadCount ?? 0

  useAutoReadVisitedNotifications(
    enabled,
    pathname,
    badgeQuery.data?.items,
    mutations.markRead.mutate
  )

  if (!enabled) return null

  function handleSelect(item: NotificationItem) {
    if (item.readAt === null && !item.requiresAction) {
      mutations.markRead.mutate(item.id)
    }
    if (item.actionUrl) setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="relative"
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
        className="flex w-[min(26rem,calc(100vw-2rem))] flex-col gap-2.5 bg-popover before:hidden"
      >
        <div className="flex min-h-9 items-center justify-between gap-2 px-1">
          <PopoverTitle>Notifikasi</PopoverTitle>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              disabled={mutations.markAllRead.isPending}
              onClick={() => mutations.markAllRead.mutate()}
            >
              Tandai semua dibaca
            </Button>
          )}
        </div>
        <NotificationFiltersBar {...filters.bar} />
        <NotificationListBody
          query={activeQuery}
          hasActiveFilter={filters.hasActiveFilter}
          onSelect={handleSelect}
          onLoadMore={filters.loadMore}
        />
        <Link
          href={routes.SETTINGS_ACCOUNT_NOTIFICATIONS}
          onClick={() => setOpen(false)}
          className="rounded-lg px-2.5 py-2 text-sm font-medium text-primary hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Atur notifikasi
        </Link>
      </PopoverContent>
    </Popover>
  )
}
