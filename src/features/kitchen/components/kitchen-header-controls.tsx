'use client'

import Link from 'next/link'
import {
  ArrowsClockwiseIcon,
  InfoIcon,
  ListBulletsIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export function KitchenHeaderControls(props: {
  soundEnabled: boolean
  onToggleSound: () => void
  onOpenRail: () => void
  isFetching: boolean
  onRefresh: () => void
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <Tooltip>
        <TooltipTrigger
          render={
            <Toggle
              variant="outline"
              pressed={props.soundEnabled}
              aria-label={
                props.soundEnabled ? 'Matikan suara notifikasi' : 'Aktifkan suara notifikasi'
              }
              onPressedChange={() => props.onToggleSound()}
              className="size-9 p-0"
            />
          }
        >
          {props.soundEnabled ? (
            <SpeakerHighIcon weight="duotone" aria-hidden="true" />
          ) : (
            <SpeakerSlashIcon weight="duotone" aria-hidden="true" />
          )}
        </TooltipTrigger>
        <TooltipContent>{props.soundEnabled ? 'Suara aktif' : 'Suara mati'}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Ringkasan dapur"
              onClick={props.onOpenRail}
              className="xl:hidden"
            />
          }
        >
          <ListBulletsIcon weight="duotone" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>Ringkasan & panggil ulang</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Muat ulang antrean dapur"
              disabled={props.isFetching}
              onClick={props.onRefresh}
            />
          }
        >
          {props.isFetching ? (
            <Spinner aria-hidden="true" />
          ) : (
            <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
          )}
        </TooltipTrigger>
        <TooltipContent>{props.isFetching ? 'Memuat…' : 'Muat ulang'}</TooltipContent>
      </Tooltip>
    </div>
  )
}

export function NoKitchenMenuAlert() {
  const routes = useDashboardRoutes()
  return (
    <Alert variant="info" role="status">
      <InfoIcon aria-hidden="true" />
      <AlertTitle>Belum ada menu yang ditandai Perlu Dapur</AlertTitle>
      <AlertDescription>
        Pesanan dari Kasir hanya masuk ke layar ini jika produknya mengaktifkan opsi perlu disiapkan
        di dapur.
      </AlertDescription>
      <AlertAction>
        <Button variant="outline" nativeButton={false} render={<Link href={routes.PRODUCTS} />}>
          Atur di Menu &amp; Stok
        </Button>
      </AlertAction>
    </Alert>
  )
}
