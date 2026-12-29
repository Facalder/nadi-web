'use client'

import { ArrowsClockwiseIcon, XIcon } from '@phosphor-icons/react'
import {
  SystemStateScreen,
  type SystemStateSupportContact
} from '@/components/layout/system-state-screen'
import { Button } from '@/components/ui/button'
import { formatDateTimeId } from '@/shared/format'

export function MaintenanceOverlay({
  message,
  estimatedEndAt,
  supportContact,
  isChecking = false,
  onCheckNow,
  previewMode = false,
  onClosePreview
}: {
  message?: string | null
  estimatedEndAt?: string | null
  supportContact?: SystemStateSupportContact | null
  isChecking?: boolean
  onCheckNow?: () => void
  previewMode?: boolean
  onClosePreview?: () => void
}) {
  const etaText = estimatedEndAt
    ? `Perkiraan selesai: ${formatDateTimeId(estimatedEndAt)} · Status diperiksa otomatis tiap 30 detik.`
    : 'Status diperiksa otomatis tiap 30 detik dan halaman kembali sendiri saat selesai.'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Halaman pemeliharaan sistem"
      className="fixed inset-0 z-50 overflow-y-auto bg-background/95 backdrop-blur-md"
    >
      {previewMode && onClosePreview && (
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card/90 px-4 py-2.5 text-sm backdrop-blur-sm sm:px-6">
          <span className="font-medium text-foreground">
            Pratinjau halaman pemeliharaan (belum diaktifkan)
          </span>
          <Button type="button" variant="outline" onClick={onClosePreview}>
            <XIcon data-icon="inline-start" aria-hidden="true" />
            <span>Tutup Pratinjau</span>
          </Button>
        </div>
      )}
      <SystemStateScreen
        layout="page"
        tone="warning"
        icon="maintenance"
        title="Nadi Web sedang dalam pemeliharaan"
        description={
          message?.trim() ||
          'Kami sedang melakukan pembaruan layanan agar toko tetap berjalan lancar. Sebentar lagi kamu bisa melanjutkan.'
        }
        dataSafeNote="Data tokomu tetap aman. Biarkan halaman ini terbuka agar isianmu tidak hilang."
        metaLine={etaText}
        supportContact={supportContact}
        primaryAction={
          onCheckNow ? (
            <Button type="button" disabled={isChecking} onClick={onCheckNow}>
              <ArrowsClockwiseIcon
                data-icon="inline-start"
                className={isChecking ? 'animate-spin' : undefined}
                aria-hidden="true"
              />
              <span>{isChecking ? 'Memeriksa…' : 'Periksa Sekarang'}</span>
            </Button>
          ) : undefined
        }
      />
    </div>
  )
}
