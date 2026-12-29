'use client'

import { ArrowsClockwiseIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import {
  NavHoverDot,
  NavHoverFrame,
  NavHoverMetricGrid,
  type NavHoverMetric
} from '@/components/layout/nav-hover-shell'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Kbd } from '@/components/ui/kbd'
import { Spinner } from '@/components/ui/spinner'
import { formatNumberId } from '@/shared/format'

const SEARCH_METRICS: NavHoverMetric[] = [
  { label: 'Katalog', value: 'Menu & Bahan', detail: 'Stok dan harga' },
  { label: 'Pelanggan', value: 'Riwayat', detail: 'Kontak dan belanja' },
  { label: 'Transaksi', value: 'Struk', detail: 'Cari pembayaran' },
  { label: 'Navigasi', value: 'Jalan pintas', detail: 'Pindah halaman cepat' }
]

function QuickSearchHoverCard({ onOpenCommand }: { onOpenCommand: () => void }) {
  return (
    <HoverCard>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            type="button"
            variant="outline"
            aria-label="Cari dan aksi cepat (Ctrl+K)"
            onClick={onOpenCommand}
            className="size-9 gap-2 p-0 @5xl/header:w-auto @5xl/header:px-2.5"
          />
        }
      >
        <MagnifyingGlassIcon weight="duotone" aria-hidden="true" />
        <Kbd className="hidden @5xl/header:inline-flex">Ctrl+K</Kbd>
      </HoverCardTrigger>
      <NavHoverFrame
        title="Cari & Aksi Cepat"
        subtitle="Pencarian cepat lintas halaman dan data"
        badge={{ tone: 'info', label: 'Ctrl+K' }}
        footer="Klik tombol atau tekan Ctrl+K untuk mulai mencari"
      >
        <NavHoverMetricGrid metrics={SEARCH_METRICS} />
      </NavHoverFrame>
    </HoverCard>
  )
}

function StoreScanHoverCard({ status }: { status: HeaderStatus }) {
  const lowStock = status.lowStockCount ?? 0
  const scanTone = status.scanPending
    ? 'info'
    : status.pendingApprovalsCount > 0 || lowStock > 0
      ? 'warn'
      : status.hasBeenScanned === false
        ? 'muted'
        : 'active'
  const scanLabel = status.scanPending
    ? 'Memeriksa'
    : status.pendingApprovalsCount > 0 || lowStock > 0
      ? 'Perlu perhatian'
      : status.hasBeenScanned === false
        ? 'Belum dicek'
        : 'Aman'
  const scanMetrics: NavHoverMetric[] = [
    {
      label: 'Stok menipis',
      value: status.lowStockCount === null ? '…' : formatNumberId(status.lowStockCount),
      detail: lowStock > 0 ? 'Perlu diisi ulang' : 'Stok aman',
      tone: lowStock > 0 ? 'warn' : 'default'
    },
    {
      label: 'Perlu keputusan',
      value: formatNumberId(status.pendingApprovalsCount),
      detail: status.pendingApprovalsCount > 0 ? 'Saran menunggu' : 'Sudah ditinjau',
      tone: status.pendingApprovalsCount > 0 ? 'warn' : 'default'
    },
    {
      label: 'Transaksi',
      value: status.transactionCount === null ? '…' : formatNumberId(status.transactionCount),
      detail: 'Hari ini'
    },
    {
      label: 'Status periksa',
      value: status.scanPending
        ? 'Berjalan'
        : status.hasBeenScanned === false
          ? 'Belum ada'
          : 'Selesai',
      detail: 'Asisten toko'
    }
  ]

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={status.scanPending ? 'Memeriksa kondisi toko' : 'Cek Kondisi Toko'}
            disabled={status.scanPending}
            onClick={status.triggerScan}
            className="relative hidden @4xl/header:inline-flex"
          />
        }
      >
        {status.scanPending ? (
          <Spinner aria-hidden="true" />
        ) : (
          <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
        )}
        <NavHoverDot tone={scanTone} />
      </HoverCardTrigger>
      <NavHoverFrame
        title="Cek Kondisi Toko"
        subtitle="Ringkasan stok, transaksi, dan saran asisten"
        badge={{ tone: scanTone, label: scanLabel }}
        footer="Klik tombol untuk memeriksa ulang kondisi toko"
      >
        <NavHoverMetricGrid metrics={scanMetrics} />
      </NavHoverFrame>
    </HoverCard>
  )
}

export function HeaderQuickTools({
  status,
  showSearch,
  onOpenCommand
}: {
  status: HeaderStatus
  showSearch: boolean
  onOpenCommand: () => void
}) {
  return (
    <>
      {showSearch && <QuickSearchHoverCard onOpenCommand={onOpenCommand} />}
      {status.canScanAi && <StoreScanHoverCard status={status} />}
    </>
  )
}
