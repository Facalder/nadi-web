'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { ArrowsClockwiseIcon } from '@phosphor-icons/react'
import { SystemStateScreen } from '@/components/layout/system-state-screen'
import { Button } from '@/components/ui/button'
import {
  extractErrorDigest,
  isChunkLoadFailure,
  reportClientErrorSafe,
  usePlatformStatusQuery
} from '@/lib/platform-status'
import { ROUTES } from '@/shared/routes'

export function RouteErrorView({
  error,
  reset,
  retry,
  layout
}: {
  error: unknown
  reset?: () => void
  retry?: () => void
  layout: 'page' | 'embedded'
}) {
  const pathname = usePathname() || '/'
  const digest = extractErrorDigest(error)
  const isChunkError = isChunkLoadFailure(error)
  const statusQuery = usePlatformStatusQuery()

  useEffect(() => {
    reportClientErrorSafe({
      code: isChunkError ? 'CHUNK_LOAD_ERROR' : 'RENDER_ERROR',
      routePattern: pathname,
      digest
    })
  }, [digest, isChunkError, pathname])

  function handleRecover() {
    if (isChunkError) {
      window.location.reload()
      return
    }
    if (retry) {
      retry()
      return
    }
    if (reset) {
      reset()
      return
    }
    window.location.reload()
  }

  return (
    <SystemStateScreen
      layout={layout}
      tone={isChunkError ? 'info' : 'destructive'}
      icon={isChunkError ? 'update' : 'error'}
      title={isChunkError ? 'Ada versi baru Nadi Web' : 'Halaman gagal dimuat'}
      description={
        isChunkError
          ? 'Tampilan aplikasi sudah diperbarui. Muat ulang halaman ini agar semua tombol kembali bekerja normal.'
          : 'Halaman ini sedang mengalami gangguan sementara. Coba muat ulang untuk melanjutkan.'
      }
      dataSafeNote="Datamu tetap aman."
      referenceCode={digest}
      supportContact={isChunkError ? null : statusQuery.data?.supportContact}
      primaryAction={
        <Button type="button" onClick={handleRecover}>
          <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
          <span>Muat Ulang Halaman</span>
        </Button>
      }
      secondaryAction={
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link href={layout === 'embedded' ? ROUTES.DASHBOARD : ROUTES.HOME} />}
        >
          {layout === 'embedded' ? 'Kembali ke Dasbor' : 'Kembali ke Beranda'}
        </Button>
      }
    />
  )
}
