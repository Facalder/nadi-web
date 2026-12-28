'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { SlidersHorizontalIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataEmptyState, DataErrorState } from '@/components/layout/state-views'
import { Button, buttonVariants } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import type { NotificationCategory } from '@/shared/enums'
import { cn } from 'cn'
import { useNotificationMutations, useNotificationsQuery } from '../hooks/use-notifications'
import type { NotificationItem } from '../types'
import {
  ALL_NOTIFICATION_CATEGORY,
  NotificationFiltersBar,
  NotificationPanelHeader,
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
      <div className="flex flex-1 flex-col justify-center p-4">
        <DataEmptyState
          title={
            hasActiveFilter
              ? 'Tidak ada notifikasi yang cocok'
              : unreadOnly
                ? 'Semua notifikasi sudah dibaca'
                : 'Belum ada notifikasi'
          }
          description={
            hasActiveFilter
              ? 'Coba ubah kata kunci atau kategori yang dipilih.'
              : unreadOnly
                ? 'Pemberitahuan baru akan muncul di sini secara otomatis.'
                : 'Pesanan dapur, stok menipis, impor, dan saran asisten tampil di sini.'
          }
          action={
            hasActiveFilter ? (
              <Button type="button" variant="outline" onClick={onResetFilters}>
                Hapus saringan
              </Button>
            ) : undefined
          }
        />
      </div>
    )
  }
  const groups = groupNotificationsByRecency(query.data.items, nowMs)
  return (
    <div className="min-h-0 flex-1 overflow-y-auto scroll-contain">
      <div className="flex flex-col gap-2 px-2 py-2">
        {groups.map((group) => (
          <section key={group.label} aria-label={group.label} className="flex flex-col gap-1">
            <h3 className="px-2.5 pt-1 text-xs font-medium text-muted-foreground">{group.label}</h3>
            <ul className="flex flex-col gap-1">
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
    </div>
  )
}

function useNotificationPanelFilters() {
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

export function NotificationPanel({
  workspaceId,
  pinned,
  onTogglePin,
  onClose
}: {
  workspaceId: string | undefined
  pinned?: boolean
  onTogglePin?: () => void
  onClose: () => void
}) {
  const routes = useDashboardRoutes()
  const [nowMs] = useState(() => Date.now())
  const filters = useNotificationPanelFilters()
  const badgeQuery = useNotificationsQuery(workspaceId)
  const needsList = filters.hasActiveFilter || filters.query.limit > 20
  const listQuery = useNotificationsQuery(workspaceId, needsList, filters.query)
  const activeQuery = needsList ? listQuery : badgeQuery
  const mutations = useNotificationMutations()
  const unreadCount = badgeQuery.data?.unreadCount ?? 0

  function handleSelect(item: NotificationItem) {
    if (item.readAt === null && !item.requiresAction) {
      mutations.markRead.mutate(item.id)
    }
    if (item.actionUrl && !pinned) onClose()
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <NotificationPanelHeader
        unreadCount={unreadCount}
        showFilters={filters.showFilters}
        markAllPending={mutations.markAllRead.isPending}
        pinned={pinned}
        onToggleFilters={filters.toggleFilters}
        onMarkAllRead={() => mutations.markAllRead.mutate()}
        onTogglePin={onTogglePin}
        onClose={onClose}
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
        hasActiveFilter={filters.hasSearchOrCategory}
        unreadOnly={filters.unreadOnly}
        nowMs={nowMs}
        onSelect={handleSelect}
        onMarkRead={(id) => mutations.markRead.mutate(id)}
        onResetFilters={filters.resetFilters}
        onLoadMore={filters.loadMore}
      />
      <div className="relative z-10 shrink-0 border-t border-border bg-[var(--surface-footer)] p-2">
        <Link
          href={routes.SETTINGS_ACCOUNT_NOTIFICATIONS}
          onClick={() => {
            if (!pinned) onClose()
          }}
          className={cn(
            buttonVariants({ variant: 'ghost' }),
            'w-full justify-start gap-2 text-muted-foreground hover:text-foreground'
          )}
        >
          <SlidersHorizontalIcon weight="duotone" aria-hidden="true" />
          <span>Atur notifikasi</span>
        </Link>
      </div>
    </div>
  )
}
