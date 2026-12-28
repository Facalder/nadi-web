'use client'

import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { BellIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatBadgeCount } from '@/shared/format'
import {
  useAutoReadVisitedNotifications,
  useNotificationMutations,
  useNotificationsQuery
} from '../hooks/use-notifications'
import { useNotificationSync, useNotificationToasts } from '../hooks/use-notification-sync'
import { NotificationSheet } from './notification-sheet'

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
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant={isOpen ? 'secondary' : 'outline'}
              size="icon"
              className="relative"
              aria-label={label}
              onClick={() => {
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
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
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
