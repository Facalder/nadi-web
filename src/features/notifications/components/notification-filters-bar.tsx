'use client'

import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Toggle } from '@/components/ui/toggle'

export const ALL_NOTIFICATION_CATEGORY = 'all'

export function NotificationFiltersBar({
  searchInput,
  onSearchChange,
  category,
  onCategoryChange,
  unreadOnly,
  onUnreadChange
}: {
  searchInput: string
  onSearchChange: (value: string) => void
  category: string
  onCategoryChange: (value: string) => void
  unreadOnly: boolean
  onUnreadChange: (pressed: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-2 px-1">
      <div className="relative">
        <MagnifyingGlassIcon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          name="notificationSearch"
          autoComplete="off"
          value={searchInput}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Cari notifikasi…"
          aria-label="Cari notifikasi"
          className="pl-8"
        />
      </div>
      <div className="flex items-center gap-2">
        <Select
          value={category}
          onValueChange={(value) => onCategoryChange(value ?? ALL_NOTIFICATION_CATEGORY)}
        >
          <SelectTrigger aria-label="Filter kategori notifikasi" className="flex-1">
            <SelectValue placeholder="Semua kategori…" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL_NOTIFICATION_CATEGORY}>Semua kategori</SelectItem>
              <SelectItem value="pos_kitchen">Dapur</SelectItem>
              <SelectItem value="stock_alert">Stok</SelectItem>
              <SelectItem value="ai_approval">Asisten</SelectItem>
              <SelectItem value="import">Impor</SelectItem>
              <SelectItem value="system">Sistem</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <Toggle
          variant="outline"
          pressed={unreadOnly}
          onPressedChange={onUnreadChange}
          aria-label="Tampilkan belum dibaca saja"
        >
          Belum dibaca
        </Toggle>
      </div>
    </div>
  )
}
