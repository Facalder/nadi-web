'use client'

import { useState } from 'react'
import { WrenchIcon } from '@phosphor-icons/react'
import { ConfirmActionDialog } from '@/components/layout/state-views'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { usePlatformStatusQuery } from '@/lib/platform-status'
import { formatDateTimeId } from '@/shared/format'
import type { AdminPlatformControlsDto } from '../types'

export function MaintenanceActiveAlert({
  initial,
  pending,
  onEnd
}: {
  initial: AdminPlatformControlsDto
  pending: boolean
  onEnd: (onDone: () => void) => void
}) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const liveMode = usePlatformStatusQuery().data?.maintenanceMode
  const startedBySchedule =
    initial.maintenanceMode === 'normal' && Boolean(initial.maintenanceScheduledStartAt)
  const activeMode =
    startedBySchedule && liveMode && liveMode !== 'normal'
      ? liveMode
      : initial.effectiveMaintenanceMode

  if (activeMode === 'normal') return null

  return (
    <>
      <Alert variant="warning" role="status">
        <WrenchIcon aria-hidden="true" />
        <AlertTitle>
          {activeMode === 'full'
            ? 'Toko sedang ditutup untuk pemeliharaan'
            : 'Toko sedang dalam mode hanya baca'}
        </AlertTitle>
        <AlertDescription>
          {startedBySchedule
            ? `Dimulai otomatis oleh jadwal ${formatDateTimeId(initial.maintenanceScheduledStartAt)}. `
            : ''}
          Pemeliharaan tidak berhenti sendiri. Akhiri setelah kamu selesai memeriksa sistem.
        </AlertDescription>
        <AlertAction>
          <Button type="button" variant="outline" onClick={() => setConfirmOpen(true)}>
            Akhiri Pemeliharaan
          </Button>
        </AlertAction>
      </Alert>
      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Akhiri pemeliharaan sekarang?"
        description="Semua toko bisa bertransaksi lagi dalam sekitar 2 menit. Jadwal dan perkiraan selesai ikut dikosongkan."
        confirmLabel="Akhiri Pemeliharaan"
        pending={pending}
        onConfirm={() => onEnd(() => setConfirmOpen(false))}
      />
    </>
  )
}
