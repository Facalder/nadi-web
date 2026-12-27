'use client'

import type { ComponentType } from 'react'
import {
  ArrowsClockwiseIcon,
  ChatCircleDotsIcon,
  CheckCircleIcon,
  ClipboardTextIcon,
  ClockIcon,
  PlusCircleIcon,
  SlidersHorizontalIcon,
  UserPlusIcon,
  WalletIcon
} from '@phosphor-icons/react'
import type { useQuickActions } from '@/components/layout/quick-action-context'
import { hasPermission, type Permission } from '@/shared/permissions'

export type CommandEntry = {
  value: string
  label: string
  icon: ComponentType<{ weight?: 'duotone'; 'aria-hidden'?: 'true' }>
  shortcut?: string
  onSelect: () => void
}

export function buildQuickEntries(params: {
  permissions: readonly Permission[]
  hasOpenShift?: boolean | null
  pendingApprovalsCount?: number
  onToggleChat?: () => void
  onTriggerScan?: () => void
  onClose: () => void
  openQuickAction: ReturnType<typeof useQuickActions>['openQuickAction']
}): CommandEntry[] {
  const {
    permissions,
    hasOpenShift,
    pendingApprovalsCount,
    onToggleChat,
    onTriggerScan,
    onClose,
    openQuickAction
  } = params
  const entries: CommandEntry[] = []

  if (hasPermission(permissions, 'cashflow:manage')) {
    entries.push(
      {
        value: 'catat uang keluar pengeluaran kas biaya',
        label: 'Catat Pengeluaran',
        icon: WalletIcon,
        onSelect: () => openQuickAction({ kind: 'cashflow', entryType: 'expense' })
      },
      {
        value: 'catat uang masuk pemasukan lain',
        label: 'Catat Pemasukan Lain',
        icon: WalletIcon,
        onSelect: () => openQuickAction({ kind: 'cashflow', entryType: 'other_income' })
      }
    )
  }
  if (hasPermission(permissions, 'products:manage')) {
    entries.push(
      {
        value: 'ubah stok bahan menu tambah kurangi',
        label: 'Ubah Stok Menu / Bahan',
        icon: SlidersHorizontalIcon,
        onSelect: () => openQuickAction({ kind: 'stock-adjust' })
      },
      {
        value: 'tambah menu baru bahan katalog',
        label: 'Tambah Menu Baru',
        icon: PlusCircleIcon,
        onSelect: () => openQuickAction({ kind: 'product-create' })
      }
    )
  }
  if (hasPermission(permissions, 'suppliers:manage')) {
    entries.push({
      value: 'buat belanja stok order pemasok restock',
      label: 'Buat Belanja Stok',
      icon: ClipboardTextIcon,
      onSelect: () => openQuickAction({ kind: 'purchase-order' })
    })
  }
  if (hasPermission(permissions, 'customers:manage')) {
    entries.push({
      value: 'tambah pelanggan baru member',
      label: 'Tambah Pelanggan',
      icon: UserPlusIcon,
      onSelect: () => openQuickAction({ kind: 'customer-create' })
    })
  }
  if (hasPermission(permissions, 'pos:shift')) {
    entries.push({
      value: 'shift kasir buka tutup laci',
      label: hasOpenShift ? 'Tutup Shift Kasir' : 'Buka Shift Kasir',
      icon: ClockIcon,
      onSelect: () => openQuickAction({ kind: hasOpenShift ? 'shift-close' : 'shift-open' })
    })
  }
  if (hasPermission(permissions, 'ai:read') && (pendingApprovalsCount ?? 0) > 0) {
    entries.push({
      value: 'tinjau saran perlu keputusan asisten',
      label: `Tinjau Saran Menunggu (${pendingApprovalsCount})`,
      icon: CheckCircleIcon,
      onSelect: () => openQuickAction({ kind: 'approval-review' })
    })
  }
  if (hasPermission(permissions, 'ai:approve_draft') && onTriggerScan) {
    entries.push({
      value: 'cek kondisi toko pemeriksaan asisten',
      label: 'Cek Kondisi Toko',
      icon: ArrowsClockwiseIcon,
      onSelect: () => {
        onClose()
        onTriggerScan()
      }
    })
  }
  if (onToggleChat) {
    entries.push({
      value: 'buka asisten toko chat tanya',
      label: 'Buka Asisten Toko',
      icon: ChatCircleDotsIcon,
      shortcut: 'Ctrl+J',
      onSelect: () => {
        onClose()
        onToggleChat()
      }
    })
  }
  return entries
}
