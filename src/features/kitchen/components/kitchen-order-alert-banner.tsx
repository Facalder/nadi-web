'use client'

import Link from 'next/link'
import {
  BellRingingIcon,
  CookingPotIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { hasPermission, type Permission } from '@/shared/permissions'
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

  return (
    <Alert
      variant="warning"
      aria-live="assertive"
      className="block shrink-0 rounded-none border-x-0 border-t-0 px-4 py-2.5 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <BellRingingIcon
            weight="duotone"
            aria-hidden="true"
            className="size-5 shrink-0 text-[#b45309] dark:text-[#fbbf24]"
          />
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 leading-snug">
            <span className="type-numeric font-heading font-semibold text-[#6b4100] dark:text-[#fffbeb]">
              {alarm.queuedCount} Pesanan Masuk
            </span>
            <span className="text-[#784905] dark:text-[#fde68a]">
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
            render={<Link href={routes.KITCHEN} />}
            className="bg-[#925400]! text-white! hover:bg-[#784400]! hover:text-white! dark:bg-[#d97706]! dark:text-[#09090b]! dark:hover:bg-[#f59e0b]!"
          >
            <CookingPotIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>Buka Dapur</span>
          </Button>
        </div>
      </div>
    </Alert>
  )
}
