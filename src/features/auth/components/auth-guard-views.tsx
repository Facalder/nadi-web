'use client'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { normalizeOperationalError } from '@/shared/api-error'

export function LoadingGate({ label = 'Memeriksa sesi…' }: { label?: string }) {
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
  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-background px-5 py-10">
      <div className="flex w-full max-w-md flex-col gap-4">
        <Alert variant={props.variant ?? 'destructive'} role="alert">
          <AlertTitle>{props.title}</AlertTitle>
          <AlertDescription>{props.message}</AlertDescription>
        </Alert>
        <div className="flex flex-wrap justify-end gap-2">
          {props.secondaryLabel && props.onSecondary && (
            <Button type="button" variant="outline" size="lg" onClick={props.onSecondary}>
              {props.secondaryLabel}
            </Button>
          )}
          <Button
            type="button"
            size="lg"
            disabled={props.primaryDisabled}
            onClick={props.onPrimary}
          >
            {props.primaryLabel}
          </Button>
        </div>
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
