'use client'

import { WifiSlashIcon } from '@phosphor-icons/react'
import { useOnlineStatus } from '@/hooks/use-online-status'

export function OfflineBanner() {
  const isOnline = useOnlineStatus()

  return (
    <div role="status" className="shrink-0">
      {!isOnline && (
        <div className="flex items-start gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm text-foreground sm:px-6 lg:px-8">
          <WifiSlashIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
          <p>
            <strong className="font-semibold">Koneksi terputus.</strong> Data mungkin sudah berubah.
            Penyimpanan dan pembayaran menunggu internet tersambung lagi, jadi jangan tutup halaman
            ini.
          </p>
        </div>
      )}
    </div>
  )
}
