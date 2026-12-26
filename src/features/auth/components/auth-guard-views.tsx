'use client'

import { WarningCircleIcon, WarningIcon } from '@phosphor-icons/react'
import { DataLoadingState } from '@/components/layout/data-loading-state'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { normalizeOperationalError } from '@/shared/api-error'

export function LoadingGate({
  label = 'Memeriksa sesi…',
  variant = 'page'
}: {
  label?: string
  variant?: 'page' | 'shell' | 'content'
}) {
  if (variant === 'content') {
    return (
      <div className="p-4 sm:p-5">
        <DataLoadingState rows={6} />
      </div>
    )
  }
  if (variant === 'shell') {
    return (
      <div role="status" aria-live="polite" className="flex min-h-dvh w-full bg-background">
        <span className="sr-only">{label}</span>
        <div
          aria-hidden="true"
          className="hidden w-64 shrink-0 flex-col gap-2 border-r border-sidebar-border bg-sidebar p-3 md:flex"
        >
          <Skeleton className="mb-4 h-10 w-full" />
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-9 w-full" />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            aria-hidden="true"
            className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-4"
          >
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-9 w-24" />
          </div>
          <div className="p-4 sm:p-5">
            <DataLoadingState rows={6} />
          </div>
        </div>
      </div>
    )
  }
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh w-full items-center justify-center bg-background px-6 text-sm text-muted-foreground"
    >
      {label}
    </div>
  )
}

function GateStatusCard(props: {
  title: string
  message: string
  variant?: 'warning' | 'destructive'
  primaryLabel: string
  primaryDisabled?: boolean
  onPrimary: () => void
  secondaryLabel?: string
  onSecondary?: () => void
}) {
  const variant = props.variant ?? 'destructive'
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-md">
        <Alert variant={variant} role="alert">
          {variant === 'warning' ? (
            <WarningIcon aria-hidden="true" />
          ) : (
            <WarningCircleIcon aria-hidden="true" />
          )}
          <AlertTitle>{props.title}</AlertTitle>
          <AlertDescription>{props.message}</AlertDescription>
          <AlertAction>
            {props.secondaryLabel && props.onSecondary && (
              <Button type="button" variant="outline" onClick={props.onSecondary}>
                {props.secondaryLabel}
              </Button>
            )}
            <Button type="button" disabled={props.primaryDisabled} onClick={props.onPrimary}>
              {props.primaryLabel}
            </Button>
          </AlertAction>
        </Alert>
      </div>
    </div>
  )
}

export function renderBlockedOrErrorGate(props: {
  isBanned: boolean
  isRecoverableError: boolean
  isOnline: boolean
  isFetching: boolean
  error: unknown
  onGoLogin: () => void
  onRetry: () => void
  onSignOut: () => void
}) {
  if (props.isBanned) {
    return (
      <GateStatusCard
        title="Akun diblokir sementara"
        message="Akun kamu sedang tidak dapat diakses. Hubungi administrator Nadi Web."
        primaryLabel="Kembali ke halaman masuk"
        onPrimary={props.onGoLogin}
      />
    )
  }
  if (!props.isRecoverableError) return null
  return (
    <GateStatusCard
      variant="warning"
      title={props.isOnline ? 'Sesi belum dapat diperiksa' : 'Koneksi sedang terputus'}
      message={
        props.isOnline
          ? normalizeOperationalError(props.error).message
          : 'Perubahan draf tetap tersimpan di perangkat ini. Sambungkan internet lalu coba lagi.'
      }
      primaryLabel={props.isFetching ? 'Mencoba ulang…' : 'Coba lagi'}
      primaryDisabled={props.isFetching}
      onPrimary={props.onRetry}
      secondaryLabel="Keluar"
      onSecondary={props.onSignOut}
    />
  )
}

export function renderWorkspaceGate(props: {
  blockedProvisioned: boolean
  suspended: boolean
  needsAutoSwitch: boolean
  switchError: unknown
  hasSwitchError: boolean
  onRetrySwitch: () => void
  onSignOut: () => void
}) {
  if (props.blockedProvisioned) {
    return (
      <GateStatusCard
        variant="warning"
        title="Akses toko belum aktif"
        message="Akun karyawan ini belum terhubung ke toko aktif. Hubungi pemilik toko."
        primaryLabel="Keluar"
        onPrimary={props.onSignOut}
      />
    )
  }
  if (props.suspended) {
    return (
      <GateStatusCard
        variant="warning"
        title="Toko sedang dinonaktifkan"
        message="Toko aktif kamu sedang dinonaktifkan sementara oleh administrator."
        primaryLabel="Keluar"
        onPrimary={props.onSignOut}
      />
    )
  }
  if (!props.needsAutoSwitch) return null
  if (props.hasSwitchError) {
    return (
      <GateStatusCard
        variant="warning"
        title="Gagal membuka toko aktif"
        message={normalizeOperationalError(props.switchError).message}
        primaryLabel="Coba lagi"
        onPrimary={props.onRetrySwitch}
        secondaryLabel="Keluar"
        onSecondary={props.onSignOut}
      />
    )
  }
  return <LoadingGate label="Menyiapkan toko aktif…" />
}
