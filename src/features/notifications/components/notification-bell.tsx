'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { BellIcon, SlidersHorizontalIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataErrorState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import type { NotificationCategory } from '@/shared/enums'
import { formatBadgeCount } from '@/shared/format'
import { cn } from 'cn'
import {
  useAutoReadVisitedNotifications,
  useNotificationMutations,
  useNotificationsQuery
} from '../hooks/use-notifications'
import { useNotificationSync, useNotificationToasts } from '../hooks/use-notification-sync'
import type { NotificationItem } from '../types'
import {
  ALL_NOTIFICATION_CATEGORY,
  NotificationFiltersBar,
  NotificationPopoverHeader,
  NotificationScopeTabs
} from './notification-filters-bar'
import {
  groupNotificationsByRecency,
  NotificationRow,
  NotificationSkeletonList
} from './notification-row'

function NotificationListBody({
  query,
  hasActiveFilter,
  unreadOnly,
  nowMs,
  onSelect,
  onMarkRead,
  onResetFilters,
  onLoadMore
}: {
  query: ReturnType<typeof useNotificationsQuery>
  hasActiveFilter: boolean
  unreadOnly: boolean
  nowMs: number
  onSelect: (item: NotificationItem) => void
  onMarkRead: (id: string) => void
  onResetFilters: () => void
  onLoadMore: () => void
}) {
  if (query.isPending) return <NotificationSkeletonList />
  if (query.isError) {
    return (
      <div className="p-3">
        <DataErrorState onRetry={() => void query.refetch()} />
      </div>
    )
  }
  if (query.data.items.length === 0) {
    return (
      <Empty className="border-0 bg-transparent px-4 py-10">
        <EmptyHeader>
          <EmptyTitle className="font-sans text-sm font-semibold">
            {hasActiveFilter
              ? 'Tidak ada notifikasi yang cocok'
              : unreadOnly
                ? 'Semua notifikasi sudah dibaca'
                : 'Belum ada notifikasi'}
          </EmptyTitle>
          <EmptyDescription className="text-[13px]">
            {hasActiveFilter
              ? 'Coba ubah kata kunci atau kategori yang dipilih.'
              : unreadOnly
                ? 'Pemberitahuan baru akan muncul di sini secara otomatis.'
                : 'Pesanan dapur, stok menipis, impor, dan saran asisten tampil di sini.'}
          </EmptyDescription>
        </EmptyHeader>
        {hasActiveFilter && (
          <Button type="button" variant="outline" onClick={onResetFilters}>
            Reset filter
          </Button>
        )}
      </Empty>
    )
  }
  const groups = groupNotificationsByRecency(query.data.items, nowMs)
  return (
    <ScrollArea className="min-h-0 max-h-[min(22rem,52dvh)] w-full flex-1">
      <div className="flex flex-col gap-2 px-2 py-2">
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label} className="flex flex-col gap-1">
            <h3 className="px-2.5 pt-1 text-xs font-medium text-muted-foreground">{group.label}</h3>
            <ul className="flex flex-col divide-y divide-border/50">
              {group.items.map((item) => (
                <NotificationRow
                  key={item.id}
                  item={item}
                  nowMs={nowMs}
                  onSelect={onSelect}
                  onMarkRead={onMarkRead}
                />
              ))}
            </ul>
          </section>
        ))}
        {query.data.hasMore && (
          <div className="px-2 pt-1 pb-1">
            <Button type="button" variant="outline" onClick={onLoadMore} className="w-full">
              Muat lebih banyak
            </Button>
          </div>
        )}
      </div>
    </ScrollArea>
  )
}

function useBellFilters() {
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [category, setCategory] = useState<string>(ALL_NOTIFICATION_CATEGORY)
  const [limit, setLimit] = useState(20)
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 250)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const hasSearchOrCategory = category !== ALL_NOTIFICATION_CATEGORY || debouncedSearch.length > 0

  return {
    unreadOnly,
    setUnreadOnly: (next: boolean) => {
      setUnreadOnly(next)
      setLimit(20)
    },
    showFilters: showFilters || hasSearchOrCategory,
    toggleFilters: () => setShowFilters((prev) => !prev),
    hasActiveFilter: unreadOnly || hasSearchOrCategory,
    hasSearchOrCategory,
    resetFilters: () => {
      setSearchInput('')
      setDebouncedSearch('')
      setCategory(ALL_NOTIFICATION_CATEGORY)
      setUnreadOnly(false)
      setLimit(20)
      setShowFilters(false)
    },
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
  const [nowMs, setNowMs] = useState(() => Date.now())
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

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) setNowMs(Date.now())
    setOpen(nextOpen)
  }

  function handleSelect(item: NotificationItem) {
    if (item.readAt === null && !item.requiresAction) {
      mutations.markRead.mutate(item.id)
    }
    if (item.actionUrl) setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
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
          <Badge
            aria-hidden="true"
            className="type-numeric absolute -top-1 -right-1 h-4.5 min-w-4.5 px-1 text-[11px] leading-none font-semibold ring-2 ring-background"
          >
            {formatBadgeCount(unreadCount)}
          </Badge>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="flex max-h-[calc(100dvh-5rem)] w-[min(27rem,calc(100vw-2rem))] flex-col gap-0 overflow-hidden p-0"
      >
        <NotificationPopoverHeader
          unreadCount={unreadCount}
          showFilters={filters.showFilters}
          markAllPending={mutations.markAllRead.isPending}
          onToggleFilters={filters.toggleFilters}
          onMarkAllRead={() => mutations.markAllRead.mutate()}
        />
        <NotificationScopeTabs
          unreadOnly={filters.unreadOnly}
          unreadCount={unreadCount}
          onChange={filters.setUnreadOnly}
        />
        {filters.showFilters && <NotificationFiltersBar {...filters.bar} />}
        <Separator />
        <NotificationListBody
          query={activeQuery}
          hasActiveFilter={filters.hasActiveFilter}
          unreadOnly={filters.unreadOnly}
          nowMs={nowMs}
          onSelect={handleSelect}
          onMarkRead={(id) => mutations.markRead.mutate(id)}
          onResetFilters={filters.resetFilters}
          onLoadMore={filters.loadMore}
        />
        <Separator />
        <div className="relative z-10 shrink-0 bg-popover p-2">
          <Link
            href={routes.SETTINGS_ACCOUNT_NOTIFICATIONS}
            onClick={() => setOpen(false)}
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              'w-full justify-start gap-2 text-muted-foreground hover:text-foreground'
            )}
          >
            <SlidersHorizontalIcon weight="regular" aria-hidden="true" />
            <span>Atur notifikasi</span>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  )
}
