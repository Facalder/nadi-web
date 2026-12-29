'use client'

import { useEffect } from 'react'
import { ArrowsClockwiseIcon, IconContext } from '@phosphor-icons/react'
import { SystemStateScreen } from '@/components/layout/system-state-screen'
import { Button } from '@/components/ui/button'
import {
  extractErrorDigest,
  isChunkLoadFailure,
  reportClientErrorSafe
} from '@/lib/platform-status'
import './css/globals.css'

export default function GlobalErrorPage({
  error,
  reset,
  retry
}: {
  error?: unknown
  reset?: () => void
  retry?: () => void
}) {
  const digest = extractErrorDigest(error)
  const isChunkError = isChunkLoadFailure(error)

  useEffect(() => {
    const prefersDark =
      typeof window !== 'undefined' &&
      (window.localStorage?.getItem('theme') === 'dark' ||
        (window.localStorage?.getItem('theme') !== 'light' &&
          window.matchMedia?.('(prefers-color-scheme: dark)').matches))
    document.documentElement.classList.toggle('dark', Boolean(prefersDark))
    reportClientErrorSafe({
      code: isChunkError ? 'CHUNK_LOAD_ERROR' : 'GLOBAL_ERROR',
      routePattern: typeof window !== 'undefined' ? window.location.pathname : '/',
      digest
    })
  }, [digest, isChunkError])

  function handleReload() {
    if (!isChunkError && (retry || reset)) {
      ;(retry ?? reset)?.()
      return
    }
    window.location.reload()
  }

  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <title>Gangguan Aplikasi | Nadi Web</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
      </head>
      <body className="min-h-dvh bg-background text-foreground antialiased">
        <IconContext.Provider value={{ weight: 'duotone', size: 16 }}>
          <main>
            <SystemStateScreen
              layout="page"
              tone={isChunkError ? 'info' : 'destructive'}
              icon={isChunkError ? 'update' : 'error'}
              title={isChunkError ? 'Ada versi baru Nadi Web' : 'Aplikasi mengalami gangguan'}
              description={
                isChunkError
                  ? 'Versi terbaru aplikasi sudah tersedia. Muat ulang aplikasi untuk melanjutkan.'
                  : 'Halaman utama belum bisa dimuat saat ini. Muat ulang aplikasi untuk mencoba lagi.'
              }
              dataSafeNote="Datamu tetap aman."
              referenceCode={digest}
              usePlainBrandLink
              primaryAction={
                <Button type="button" onClick={handleReload}>
                  <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
                  <span>Muat Ulang Aplikasi</span>
                </Button>
              }
            />
          </main>
        </IconContext.Provider>
      </body>
    </html>
  )
}
