'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  MagnifyingGlassIcon,
  PulseIcon,
  PushPinIcon,
  PushPinSlashIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon,
  XIcon
} from '@phosphor-icons/react'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAdminAlertPulse } from '@/lib/admin-alert-pulse'
import { formatBadgeCount } from '@/shared/format'
import { INCIDENT_VIEW_EMPTY } from '@/shared/monitoring-format'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'
import { isAdminAlertSoundEnabled, setAdminAlertSoundEnabled } from '../hooks/admin-alert-sound'
import { useIncidentsQuery } from '../hooks/use-monitoring'
import { incidentHref } from '../incident-links'
import type { IncidentScope } from '../types'
import { IncidentList } from './incident-list'

type PanelView = 'open' | 'active'
type ScopeOption = 'all' | IncidentScope

const SCOPE_OPTIONS: ReadonlyArray<{ value: ScopeOption; label: string }> = [
  { value: 'all', label: 'Semua' },
  { value: 'store', label: 'Toko' },
  { value: 'system', label: 'Layanan' }
]

function AdminAlertPanelHeader({
  showFilters,
  soundEnabled,
  pinned,
  onToggleFilters,
  onToggleSound,
  onTogglePin,
  onClose
}: {
  showFilters: boolean
  soundEnabled: boolean
  pinned?: boolean
  onToggleFilters: () => void
  onToggleSound: () => void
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
                aria-label="Saring sumber masalah"
                className="size-9 px-0"
              />
            }
          >
            <MagnifyingGlassIcon weight="duotone" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Saring sumber</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            render={
              <Toggle
                pressed={soundEnabled}
                onPressedChange={onToggleSound}
                aria-label={soundEnabled ? 'Bisukan suara notifikasi' : 'Nyalakan suara notifikasi'}
                className="size-9 px-0"
              />
            }
          >
            {soundEnabled ? (
              <SpeakerHighIcon weight="duotone" aria-hidden="true" />
            ) : (
              <SpeakerSlashIcon weight="duotone" aria-hidden="true" />
            )}
          </TooltipTrigger>
          <TooltipContent>{soundEnabled ? 'Suara aktif' : 'Suara dibisukan'}</TooltipContent>
        </Tooltip>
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

function AdminAlertPanelBody({
  query,
  view,
  scope,
  pinned,
  onClearScope,
  onClose
}: {
  query: ReturnType<typeof useIncidentsQuery>
  view: PanelView
  scope: ScopeOption
  pinned?: boolean
  onClearScope: () => void
  onClose: () => void
}) {
  const router = useRouter()
  const items = query.data?.items ?? []

  if (query.isPending) return <DataLoadingState rows={3} />
  if (query.isError && items.length === 0) {
    return <DataErrorState onRetry={() => void query.refetch()} />
  }
  if (items.length === 0) {
    return (
      <DataEmptyState
        {...(scope !== 'all'
          ? {
              title: 'Tidak ada masalah yang cocok',
              description: 'Ubah sumber untuk melihat masalah lain.'
            }
          : INCIDENT_VIEW_EMPTY[view])}
        action={
          scope !== 'all' ? (
            <Button type="button" variant="outline" onClick={onClearScope}>
              Hapus saringan
            </Button>
          ) : undefined
        }
      />
    )
  }
  return (
    <IncidentList
      incidents={items}
      label="Daftar notifikasi masalah"
      onSelect={(incidentId) => {
        if (!pinned) onClose()
        router.push(incidentHref(incidentId))
      }}
    />
  )
}

export function AdminAlertPanel({
  pinned,
  onTogglePin,
  onClose
}: {
  pinned?: boolean
  onTogglePin?: () => void
  onClose: () => void
}) {
  const [view, setView] = useState<PanelView>('open')
  const [scope, setScope] = useState<ScopeOption>('all')
  const [showFilters, setShowFilters] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(() => isAdminAlertSoundEnabled())
  const pulse = useAdminAlertPulse()
  const unseenCount = pulse?.unseenCount ?? 0
  const query = useIncidentsQuery({
    view,
    scope: scope === 'all' ? undefined : scope,
    limit: 20
  })

  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <AdminAlertPanelHeader
        showFilters={showFilters || scope !== 'all'}
        soundEnabled={soundEnabled}
        pinned={pinned}
        onToggleFilters={() => setShowFilters((prev) => !prev)}
        onToggleSound={() => {
          const next = !soundEnabled
          setSoundEnabled(next)
          setAdminAlertSoundEnabled(next)
        }}
        onTogglePin={onTogglePin}
        onClose={onClose}
      />
      <div className="px-4 pt-3 pb-2.5">
        <Tabs value={view} onValueChange={(next) => setView(next as PanelView)}>
          <TabsList aria-label="Tampilan masalah" className="w-full">
            <TabsTrigger value="open" className="min-w-0 flex-1 gap-1.5 px-2 text-xs">
              <span className="truncate">Belum ditangani</span>
              {unseenCount > 0 && (
                <Badge variant="secondary" className="type-numeric h-5 min-w-5 shrink-0 px-1.5">
                  {formatBadgeCount(unseenCount)}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="active" className="min-w-0 flex-1 px-2 text-xs">
              <span className="truncate">Semua aktif</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      {(showFilters || scope !== 'all') && (
        <div className="px-4 pb-3">
          <ToggleGroup
            variant="outline"
            spacing={1}
            aria-label="Filter sumber masalah"
            value={[scope]}
            onValueChange={(values) => {
              const picked = values[0] as ScopeOption | undefined
              if (picked) setScope(picked)
            }}
          >
            {SCOPE_OPTIONS.map((option) => (
              <ToggleGroupItem key={option.value} value={option.value}>
                {option.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      )}
      <Separator />
      <div className="min-h-0 flex-1 overflow-y-auto scroll-contain">
        <div className="flex flex-col gap-3 p-3">
          <AdminAlertPanelBody
            query={query}
            view={view}
            scope={scope}
            pinned={pinned}
            onClearScope={() => setScope('all')}
            onClose={onClose}
          />
        </div>
      </div>
      <div className="relative z-10 shrink-0 border-t border-border bg-[var(--surface-footer)] p-2">
        <Link
          href={ROUTES.ADMIN_MONITORING}
          onClick={() => {
            if (!pinned) onClose()
          }}
          className={cn(
            buttonVariants({ variant: 'ghost' }),
            'w-full justify-start gap-2 text-muted-foreground hover:text-foreground'
          )}
        >
          <PulseIcon weight="duotone" aria-hidden="true" />
          <span>Buka Pemantauan</span>
        </Link>
      </div>
    </div>
  )
}
