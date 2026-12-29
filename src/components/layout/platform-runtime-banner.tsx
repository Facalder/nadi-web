'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  ArrowsClockwiseIcon,
  InfoIcon,
  WarningIcon,
  WrenchIcon,
  XIcon
} from '@phosphor-icons/react'
import { MaintenanceOverlay } from '@/components/layout/maintenance-overlay'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  isChunkLoadFailure,
  reportClientErrorSafe,
  usePlatformStatusQuery
} from '@/lib/platform-status'
import { formatDateTimeId } from '@/shared/format'
import { ROUTES } from '@/shared/routes'

const MAINTENANCE_EXEMPT_PUBLIC_PATHS = new Set<string>([
  ROUTES.HOME,
  ROUTES.PRIVACY,
  ROUTES.TERMS,
  ROUTES.LOGIN
])

function isSuperAdminCached(queryClient: ReturnType<typeof useQueryClient>): boolean {
  const me = queryClient.getQueryData<{ user?: { role?: string } }>(['auth', 'me'])
  return me?.user?.role === 'super_admin'
}

export function PlatformRuntimeGuard() {
  const pathname = usePathname() || '/'
  const queryClient = useQueryClient()
  const initialVersionRef = useRef<string | null>(null)
  const [versionChanged, setVersionChanged] = useState(false)

  const statusQuery = usePlatformStatusQuery({
    pollIntervalMs: (data) => (data?.maintenanceMode === 'full' ? 30_000 : 60_000)
  })
  const status = statusQuery.data

  useEffect(() => {
    if (!status?.appVersion) return
    if (initialVersionRef.current === null) {
      initialVersionRef.current = status.appVersion
      return
    }
    if (initialVersionRef.current !== status.appVersion) {
      setVersionChanged(true)
    }
  }, [status?.appVersion])

  useEffect(() => {
    const handleWindowError = (event: ErrorEvent) => {
      if (!isChunkLoadFailure(event.error ?? event.message)) return
      setVersionChanged(true)
      reportClientErrorSafe({ code: 'CHUNK_LOAD_ERROR', routePattern: pathname })
    }
    const handleRejection = (event: PromiseRejectionEvent) => {
      if (!isChunkLoadFailure(event.reason)) return
      setVersionChanged(true)
      reportClientErrorSafe({ code: 'CHUNK_LOAD_ERROR', routePattern: pathname })
    }
    window.addEventListener('error', handleWindowError)
    window.addEventListener('unhandledrejection', handleRejection)
    return () => {
      window.removeEventListener('error', handleWindowError)
      window.removeEventListener('unhandledrejection', handleRejection)
    }
  }, [pathname])

  const isExemptRoute =
    MAINTENANCE_EXEMPT_PUBLIC_PATHS.has(pathname) || pathname.startsWith(ROUTES.ADMIN)
  const isAdmin = isSuperAdminCached(queryClient)
  const shouldBlockOverlay = status?.maintenanceMode === 'full' && !isExemptRoute && !isAdmin

  return (
    <>
      {versionChanged && (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md sm:left-auto sm:right-6">
          <Alert variant="info" role="status">
            <ArrowsClockwiseIcon aria-hidden="true" />
            <AlertTitle>Ada versi baru Nadi Web</AlertTitle>
            <AlertDescription>
              Muat ulang halaman agar kamu memakai pembaruan terbaru.
            </AlertDescription>
            <AlertAction>
              <Button type="button" onClick={() => window.location.reload()}>
                Muat Ulang
              </Button>
            </AlertAction>
          </Alert>
        </div>
      )}
      {shouldBlockOverlay && status && (
        <MaintenanceOverlay
          message={status.maintenanceMessage}
          estimatedEndAt={status.maintenanceEstimatedEndAt}
          supportContact={status.supportContact}
          isChecking={statusQuery.isFetching}
          onCheckNow={() => void statusQuery.refetch()}
        />
      )}
    </>
  )
}

export function PlatformStatusBanners({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const pathname = usePathname()
  const statusQuery = usePlatformStatusQuery()
  const status = statusQuery.data
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string | null>(null)

  if (!status) return null
  if (status.maintenanceMode !== 'normal' && pathname === ROUTES.ADMIN_CONTROLS) return null

  if (status.maintenanceMode === 'full' && isSuperAdmin) {
    return (
      <div className="px-4 pt-3 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <Alert variant="warning" role="status">
            <WrenchIcon aria-hidden="true" />
            <AlertTitle>Pemeliharaan penuh sedang aktif</AlertTitle>
            <AlertDescription>
              Pengguna toko melihat halaman pemeliharaan. Kamu tetap bisa mengelola sistem sebagai
              super admin.
            </AlertDescription>
            <AlertAction>
              <Button
                variant="outline"
                nativeButton={false}
                render={<Link href={ROUTES.ADMIN_CONTROLS} />}
              >
                Kelola Pemeliharaan
              </Button>
            </AlertAction>
          </Alert>
        </div>
      </div>
    )
  }

  if (status.maintenanceMode === 'read_only') {
    return (
      <div className="px-4 pt-3 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <Alert variant="warning" role="status">
            <WrenchIcon aria-hidden="true" />
            <AlertTitle>Mode hanya baca sedang aktif</AlertTitle>
            <AlertDescription>
              {status.maintenanceMessage?.trim() ||
                'Kamu masih bisa melihat data, tetapi perubahan dan transaksi sementara belum bisa disimpan.'}
              {status.maintenanceEstimatedEndAt
                ? ` Perkiraan selesai: ${formatDateTimeId(status.maintenanceEstimatedEndAt)}.`
                : ''}
            </AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  if (status.scheduledMaintenance) {
    const modeLabel =
      status.scheduledMaintenance.mode === 'read_only' ? 'hanya baca' : 'pemeliharaan penuh'
    return (
      <div className="px-4 pt-3 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <Alert variant="warning" role="status">
            <WarningIcon aria-hidden="true" />
            <AlertTitle>Pemeliharaan terjadwal</AlertTitle>
            <AlertDescription>
              Mode {modeLabel} akan dimulai pada{' '}
              {formatDateTimeId(status.scheduledMaintenance.startAt)}.
              {status.scheduledMaintenance.message
                ? ` ${status.scheduledMaintenance.message}`
                : ' Simpan pekerjaanmu sebelum waktu tersebut.'}
            </AlertDescription>
          </Alert>
        </div>
      </div>
    )
  }

  const announcement = status.announcement
  if (
    !isSuperAdmin &&
    announcement?.enabled &&
    announcement.message &&
    dismissedAnnouncement !== announcement.message
  ) {
    return (
      <div className="px-4 pt-3 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-7xl">
          <Alert variant={announcement.tone === 'warning' ? 'warning' : 'info'} role="status">
            {announcement.tone === 'warning' ? (
              <WarningIcon aria-hidden="true" />
            ) : (
              <InfoIcon aria-hidden="true" />
            )}
            <AlertTitle>Pengumuman</AlertTitle>
            <AlertDescription>{announcement.message}</AlertDescription>
            <AlertAction>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Tutup pengumuman"
                onClick={() => setDismissedAnnouncement(announcement.message)}
              >
                <XIcon aria-hidden="true" />
              </Button>
            </AlertAction>
          </Alert>
        </div>
      </div>
    )
  }

  return null
}
