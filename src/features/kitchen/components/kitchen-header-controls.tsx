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

export function KitchenHeaderControls(props: {
  soundEnabled: boolean
  onToggleSound: () => void
  onOpenRail: () => void
  isFetching: boolean
  onRefresh: () => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Toggle
        variant="outline"
        pressed={props.soundEnabled}
        onPressedChange={() => props.onToggleSound()}
        className="gap-1.5"
      >
        {props.soundEnabled ? (
          <SpeakerHighIcon weight="duotone" aria-hidden="true" />
        ) : (
          <SpeakerSlashIcon weight="duotone" aria-hidden="true" />
        )}
        <span className="sr-only sm:not-sr-only">
          {props.soundEnabled ? 'Suara Aktif' : 'Suara Mati'}
        </span>
      </Toggle>
      <Button
        type="button"
        variant="outline"
        onClick={props.onOpenRail}
        className="gap-1.5 xl:hidden"
      >
        <ListBulletsIcon weight="duotone" aria-hidden="true" />
        <span>Ringkasan</span>
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={props.isFetching}
        onClick={props.onRefresh}
        className="gap-1.5"
      >
        {props.isFetching ? (
          <Spinner aria-hidden="true" />
        ) : (
          <ArrowsClockwiseIcon aria-hidden="true" />
        )}
        <span className="sr-only sm:not-sr-only">
          {props.isFetching ? 'Memuat…' : 'Muat Ulang'}
        </span>
      </Button>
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
