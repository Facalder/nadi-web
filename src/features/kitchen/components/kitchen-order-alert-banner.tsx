'use client'

import Link from 'next/link'
import {
  BellRingingIcon,
  CookingPotIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { hasPermission, type Permission } from '@/shared/permissions'
import { cn } from 'cn'
import { useKitchenOrderAlarm } from '../hooks/use-kitchen-order-alarm'

export function KitchenOrderAlertBanner({
  workspaceId,
  permissions,
  isOnKitchenPage
}: {
  workspaceId: string | undefined
  permissions: readonly Permission[]
  isOnKitchenPage: boolean
}) {
  const routes = useDashboardRoutes()
  const canKitchen = hasPermission(permissions, 'pos:kitchen')
  const alarm = useKitchenOrderAlarm({
    enabled: canKitchen,
    isOnKitchenPage,
    workspaceId
  })

  if (alarm.queuedCount <= 0) return null

  const activeAlert = !alarm.isSilenced

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={cn(
        'shrink-0 border-b px-4 py-2.5 text-sm text-foreground transition-colors duration-220 sm:px-6 lg:px-8',
        activeAlert
          ? 'border-amber-500/45 bg-amber-500/15 shadow-[inset_0_-1px_0_rgb(245_158_11/0.25)]'
          : 'border-amber-500/25 bg-amber-500/8'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="relative flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300">
            {activeAlert && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-lg bg-amber-500/35 motion-safe:animate-ping"
              />
            )}
            <BellRingingIcon
              weight="duotone"
              aria-hidden="true"
              className={cn('relative size-4.5', activeAlert && 'motion-safe:animate-pulse')}
            />
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
            <Badge
              variant="default"
              className={cn(
                'type-numeric gap-1.5 bg-amber-600 text-white dark:bg-amber-500 dark:text-zinc-950',
                activeAlert && 'motion-safe:animate-pulse'
              )}
            >
              <span className="relative flex size-2" aria-hidden="true">
                {activeAlert && (
                  <span className="absolute inline-flex size-full rounded-full bg-white opacity-75 motion-safe:animate-ping" />
                )}
                <span className="relative inline-flex size-2 rounded-full bg-white" />
              </span>
              <span>{alarm.queuedCount} Pesanan Masuk</span>
            </Badge>
            <span className="text-foreground">
              {alarm.isSilenced
                ? 'Suara disenyapkan untuk pesanan ini. Buka Dapur untuk segera memproses.'
                : alarm.autoplayBlocked
                  ? 'Klik di mana saja untuk membunyikan peringatan atau langsung buka halaman Dapur.'
                  : 'Menunggu di Dapur. Peringatan terus berulang sampai halaman Dapur dibuka.'}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {alarm.isSilenced ? (
            <Button type="button" variant="outline" onClick={alarm.resumeRingtone}>
              <SpeakerHighIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Bunyikan</span>
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={alarm.silenceCurrentOrders}>
              <SpeakerSlashIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Senyapkan</span>
            </Button>
          )}
          <Button
            nativeButton={false}
            className={cn(
              activeAlert && 'ring-2 ring-primary/35 ring-offset-1 ring-offset-background'
            )}
            render={<Link href={routes.KITCHEN} />}
          >
            <CookingPotIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>Buka Dapur</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
