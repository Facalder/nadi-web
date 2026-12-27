'use client'

import { WifiSlashIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useOnlineStatus } from '@/hooks/use-online-status'

export function OfflineBanner() {
  const isOnline = useOnlineStatus()

  if (isOnline) return null

  return (
    <Alert variant="warning" role="status" className="shrink-0 rounded-none border-x-0 border-t-0">
      <WifiSlashIcon aria-hidden="true" />
      <AlertTitle>Koneksi terputus</AlertTitle>
      <AlertDescription>
        Data mungkin sudah berubah. Penyimpanan dan pembayaran menunggu internet tersambung lagi,
        jadi jangan tutup halaman ini.
      </AlertDescription>
    </Alert>
  )
}
