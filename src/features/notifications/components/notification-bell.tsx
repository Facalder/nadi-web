'use client'

import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { BellIcon } from '@phosphor-icons/react'
import { NAV_DOT_CLASSES, NavHoverFrame } from '@/components/layout/nav-hover-shell'
import { DataEmptyState, DataErrorState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Item } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { useNow } from '@/hooks/use-now'
import { formatBadgeCount, formatNumberId } from '@/shared/format'
import { cn } from 'cn'
import {
  useAutoReadVisitedNotifications,
  useNotificationMutations,
  useNotificationsQuery
} from '../hooks/use-notifications'
import { useNotificationSync, useNotificationToasts } from '../hooks/use-notification-sync'
import type { NotificationItem } from '../types'
import { CATEGORY_LABELS, formatRelativeNotificationTime } from './notification-row'
import { NotificationSheet } from './notification-sheet'

function dotClassForNotification(item: NotificationItem): string {
  if (item.readAt !== null) return NAV_DOT_CLASSES.muted
  if (item.severity === 'critical') return NAV_DOT_CLASSES.danger
  if (item.severity === 'warning') return NAV_DOT_CLASSES.warn
  return NAV_DOT_CLASSES.info
}

function NotificationPreviewList({ items }: { items: readonly NotificationItem[] }) {
  const nowMs = useNow()
  return (
    <ul aria-label="Pratinjau notifikasi terbaru" className="flex flex-col gap-2">
      {items.map((item) => (
        <Item
          key={item.id}
          variant="outline"
          render={<li />}
          className="flex-nowrap items-start gap-2.5 rounded-lg px-3 py-2"
        >
          <span
            aria-hidden="true"
            className={cn('mt-1.5 size-2 shrink-0 rounded-full', dotClassForNotification(item))}
          />
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                'block truncate text-sm',
                item.readAt === null
                  ? 'font-medium text-foreground'
                  : 'font-normal text-muted-foreground'
              )}
            >
              {item.title}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {CATEGORY_LABELS[item.category]} ·{' '}
              {formatRelativeNotificationTime(item.createdAt, nowMs)}
            </span>
          </span>
        </Item>
      ))}
    </ul>
  )
}

export function NotificationBell({
  workspaceId,
  open,
  onToggle
}: {
  workspaceId: string | undefined
  open?: boolean
  onToggle?: () => void
}) {
  const enabled = Boolean(workspaceId)
  const pathname = usePathname()
  const [internalOpen, setInternalOpen] = useState(false)
  const [hoverOpen, setHoverOpen] = useState(false)
  const isControlled = Boolean(onToggle)
  const isOpen = isControlled ? Boolean(open) : internalOpen

  useNotificationSync(workspaceId)

  const badgeQuery = useNotificationsQuery(workspaceId)
  useNotificationToasts(
    workspaceId,
    badgeQuery.isPlaceholderData ? undefined : badgeQuery.data?.items
  )
  const mutations = useNotificationMutations()
  const unreadCount = badgeQuery.data?.unreadCount ?? 0
  const preview = badgeQuery.data?.items.slice(0, 3) ?? []

  useAutoReadVisitedNotifications(
    enabled,
    pathname,
    badgeQuery.data?.items,
    mutations.markRead.mutate
  )

  if (!enabled) return null

  const label = unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : 'Notifikasi'

  return (
    <>
      <HoverCard open={isOpen ? false : hoverOpen} onOpenChange={setHoverOpen}>
        <HoverCardTrigger
          delay={250}
          closeDelay={180}
          render={
            <Button
              type="button"
              variant={isOpen ? 'secondary' : 'outline'}
              size="icon"
              className="relative"
              aria-label={label}
              onClick={() => {
                setHoverOpen(false)
                if (onToggle) onToggle()
                else setInternalOpen((prev) => !prev)
              }}
            />
          }
        >
          <BellIcon weight="duotone" aria-hidden="true" />
          {unreadCount > 0 && (
            <Badge
              variant="accent"
              aria-hidden="true"
              className="type-numeric absolute -top-1 -right-1 h-4.5 min-w-4.5 px-1 text-xs leading-none font-semibold ring-2 ring-background"
            >
              {formatBadgeCount(unreadCount)}
            </Badge>
          )}
        </HoverCardTrigger>
        <NavHoverFrame
          title="Notifikasi Toko"
          subtitle={
            badgeQuery.isPending
              ? 'Memuat notifikasi…'
              : badgeQuery.isError
                ? 'Notifikasi belum tersedia'
                : unreadCount > 0
                  ? `${formatNumberId(unreadCount)} belum dibaca`
                  : 'Semua notifikasi sudah dibaca'
          }
          badge={
            badgeQuery.isPending || badgeQuery.isError
              ? null
              : unreadCount > 0
                ? { tone: 'warn', label: `${formatNumberId(unreadCount)} baru` }
                : { tone: 'active', label: 'Dibaca' }
          }
          footer="Klik lonceng untuk membuka panel notifikasi lengkap"
        >
          {badgeQuery.isPending ? (
            <Skeleton className="h-24 w-full rounded-lg" />
          ) : badgeQuery.isError ? (
            <DataErrorState
              message="Notifikasi toko belum bisa dimuat."
              onRetry={() => void badgeQuery.refetch()}
            />
          ) : preview.length === 0 ? (
            <DataEmptyState
              title="Belum ada notifikasi"
              description="Kabar stok, dapur, dan saran asisten akan tampil di sini."
              className="p-4"
            />
          ) : (
            <NotificationPreviewList items={preview} />
          )}
        </NavHoverFrame>
      </HoverCard>
      {!isControlled && (
        <NotificationSheet
          workspaceId={workspaceId}
          open={internalOpen}
          onOpenChange={setInternalOpen}
        />
      )}
    </>
  )
}
