'use client'

import {
  ChecksIcon,
  MagnifyingGlassIcon,
  PushPinIcon,
  PushPinSlashIcon,
  XIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatBadgeCount } from '@/shared/format'

export const ALL_NOTIFICATION_CATEGORY = 'all'

const CATEGORY_FILTER_OPTIONS = [
  { value: ALL_NOTIFICATION_CATEGORY, label: 'Semua' },
  { value: 'pos_kitchen', label: 'Dapur' },
  { value: 'stock_alert', label: 'Stok' },
  { value: 'ai_approval', label: 'Asisten' },
  { value: 'import', label: 'Impor' },
  { value: 'system', label: 'Sistem' }
] as const

export function NotificationPanelHeader({
  unreadCount,
  showFilters,
  markAllPending,
  pinned,
  onToggleFilters,
  onMarkAllRead,
  onTogglePin,
  onClose
}: {
  unreadCount: number
  showFilters: boolean
  markAllPending: boolean
  pinned?: boolean
  onToggleFilters: () => void
  onMarkAllRead: () => void
  onTogglePin?: () => void
  onClose: () => void
}) {
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
      <div className="min-w-0">
        <h2 className="truncate font-heading text-sm font-bold text-foreground">Notifikasi</h2>
      </div>
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger
            render={
              <Toggle
                pressed={showFilters}
                onPressedChange={onToggleFilters}
                aria-label="Cari dan saring notifikasi"
                className="size-9 px-0"
              />
            }
          >
            <MagnifyingGlassIcon weight="duotone" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Cari &amp; saring</TooltipContent>
        </Tooltip>
        {unreadCount > 0 && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Tandai semua dibaca"
                  disabled={markAllPending}
                  onClick={onMarkAllRead}
                />
              }
            >
              <ChecksIcon weight="duotone" aria-hidden="true" />
            </TooltipTrigger>
            <TooltipContent>Tandai semua dibaca</TooltipContent>
          </Tooltip>
        )}
        {onTogglePin && (
          <Tooltip>
            <TooltipTrigger
              render={
                <Toggle
                  pressed={Boolean(pinned)}
                  onPressedChange={() => onTogglePin()}
                  aria-label={
                    pinned ? 'Lepas sematan panel notifikasi' : 'Sematkan panel notifikasi'
                  }
                  className="size-9 px-0"
                />
              }
            >
              {pinned ? (
                <PushPinSlashIcon weight="duotone" aria-hidden="true" />
              ) : (
                <PushPinIcon weight="duotone" aria-hidden="true" />
              )}
            </TooltipTrigger>
            <TooltipContent>{pinned ? 'Lepas sematan' : 'Sematkan panel'}</TooltipContent>
          </Tooltip>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Tutup panel notifikasi"
          onClick={onClose}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

export function NotificationScopeTabs({
  unreadOnly,
  unreadCount,
  onChange
}: {
  unreadOnly: boolean
  unreadCount: number
  onChange: (unreadOnly: boolean) => void
}) {
  return (
    <div className="px-4 pt-3 pb-2.5">
      <Tabs
        value={unreadOnly ? 'unread' : 'all'}
        onValueChange={(value) => onChange(value === 'unread')}
      >
        <TabsList aria-label="Tampilan notifikasi" className="w-full">
          <TabsTrigger value="all" className="min-w-0 flex-1 px-2 text-xs">
            <span className="truncate">Semua</span>
          </TabsTrigger>
          <TabsTrigger value="unread" className="min-w-0 flex-1 gap-1.5 px-2 text-xs">
            <span className="truncate">Belum dibaca</span>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="type-numeric h-5 min-w-5 shrink-0 px-1.5">
                {formatBadgeCount(unreadCount)}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </div>
  )
}

export function NotificationFiltersBar({
  searchInput,
  onSearchChange,
  category,
  onCategoryChange
}: {
  searchInput: string
  onSearchChange: (value: string) => void
  category: string
  onCategoryChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-2 px-4 pb-3">
      <InputGroup>
        <InputGroupAddon align="inline-start">
          <MagnifyingGlassIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          name="notificationSearch"
          autoComplete="off"
          value={searchInput}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Cari notifikasi…"
          aria-label="Cari notifikasi"
        />
        {searchInput && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Hapus pencarian notifikasi"
              onClick={() => onSearchChange('')}
            >
              <XIcon aria-hidden="true" />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>
      <div className="max-w-full overflow-x-auto pb-0.5">
        <ToggleGroup
          variant="outline"
          spacing={1}
          aria-label="Filter kategori notifikasi"
          value={[category]}
          onValueChange={(next) => {
            const picked = next[0]
            if (picked) onCategoryChange(picked)
          }}
        >
          {CATEGORY_FILTER_OPTIONS.map((opt) => (
            <ToggleGroupItem key={opt.value} value={opt.value}>
              {opt.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}
