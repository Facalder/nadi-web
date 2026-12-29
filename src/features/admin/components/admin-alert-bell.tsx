'use client'

import { useState } from 'react'
import { BellIcon } from '@phosphor-icons/react'
import { DataEmptyState, DataErrorState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Item } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { useAdminAlertPulse } from '@/lib/admin-alert-pulse'
import { formatBadgeCount, formatNumberId } from '@/shared/format'
import { INCIDENT_SEVERITY_LABELS } from '@/shared/monitoring-labels'
import { cn } from 'cn'
import { useIncidentToasts } from '../hooks/use-incident-toasts'
import { useIncidentsQuery } from '../hooks/use-monitoring'
import type { IncidentDto } from '../types'
import { AdminAlertSheet } from './admin-alert-sheet'
import { NAV_DOT_CLASSES, NavHoverFrame } from '@/components/layout/nav-hover-shell'
import { TimeAgo } from './time-ago'

const SEVERITY_DOT_TONES = {
  critical: NAV_DOT_CLASSES.danger,
  warning: NAV_DOT_CLASSES.warn,
  info: NAV_DOT_CLASSES.info
} as const

function AlertPreviewList({ preview }: { preview: readonly IncidentDto[] }) {
  return (
    <ul aria-label="Pratinjau masalah aktif" className="flex flex-col gap-2">
      {preview.map((item) => (
        <Item
          key={item.id}
          variant="outline"
          render={<li />}
          className="flex-nowrap items-start gap-2.5 rounded-lg px-3 py-2"
        >
          <span
            aria-hidden="true"
            className={cn('mt-1.5 size-2 shrink-0 rounded-full', SEVERITY_DOT_TONES[item.severity])}
          />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {INCIDENT_SEVERITY_LABELS[item.severity]}
              {item.workspaceName ? ` · ${item.workspaceName}` : ''} ·{' '}
              <TimeAgo value={item.lastDetectedAt} />
            </span>
          </span>
        </Item>
      ))}
    </ul>
  )
}

export function AdminAlertBell({ open, onToggle }: { open?: boolean; onToggle?: () => void }) {
  const [internalOpen, setInternalOpen] = useState(false)
  const [hoverOpen, setHoverOpen] = useState(false)
  const isControlled = Boolean(onToggle)
  const isOpen = isControlled ? Boolean(open) : internalOpen
  const query = useIncidentsQuery({ view: 'open', limit: 20 })
  const pulse = useAdminAlertPulse()
  const unseenCount = pulse?.unseenCount ?? 0
  const incidents = query.data?.items ?? []
  const preview = incidents.slice(0, 3)
  useIncidentToasts(query.data?.items)

  const label = unseenCount > 0 ? `Notifikasi, ${unseenCount} belum dilihat` : 'Notifikasi'
  const hasCritical = incidents.some((item) => item.severity === 'critical')
  const badge =
    unseenCount > 0
      ? {
          tone: hasCritical ? ('danger' as const) : ('warn' as const),
          label: `${formatNumberId(unseenCount)} baru`
        }
      : incidents.length > 0
        ? {
            tone: hasCritical ? ('danger' as const) : ('warn' as const),
            label: `${formatNumberId(incidents.length)} aktif`
          }
        : { tone: 'active' as const, label: 'Aman' }

  return (
    <>
      <HoverCard open={isOpen ? false : hoverOpen} onOpenChange={setHoverOpen}>
        <HoverCardTrigger
          delay={250}
          closeDelay={180}
          render={
            <Button
              type="button"
              variant={isOpen ? 'secondary' : 'outline'}
              size="icon"
              className="relative"
              aria-label={label}
              onClick={() => {
                setHoverOpen(false)
                if (onToggle) onToggle()
                else setInternalOpen((prev) => !prev)
              }}
            />
          }
        >
          <BellIcon weight="duotone" aria-hidden="true" />
          {unseenCount > 0 && (
            <Badge
              variant="accent"
              aria-hidden="true"
              className="type-numeric absolute -top-1 -right-1 h-4.5 min-w-4.5 px-1 text-xs leading-none font-semibold ring-2 ring-background"
            >
              {formatBadgeCount(unseenCount)}
            </Badge>
          )}
        </HoverCardTrigger>
        <NavHoverFrame
          title="Notifikasi Platform"
          subtitle={
            query.isPending
              ? 'Memuat masalah aktif…'
              : query.isError
                ? 'Ringkasan belum tersedia'
                : incidents.length > 0
                  ? `${formatNumberId(incidents.length)} masalah menunggu ditangani`
                  : 'Tidak ada masalah menunggu'
          }
          badge={query.isPending || query.isError ? null : badge}
          footer="Klik lonceng untuk membuka panel notifikasi lengkap"
        >
          {query.isPending ? (
            <Skeleton className="h-24 w-full rounded-lg" />
          ) : query.isError ? (
            <DataErrorState
              message="Daftar masalah belum bisa dimuat."
              onRetry={() => void query.refetch()}
            />
          ) : preview.length === 0 ? (
            <DataEmptyState
              title="Semua tenang"
              description="Masalah baru dari toko atau layanan akan tampil di sini."
              className="p-4"
            />
          ) : (
            <AlertPreviewList preview={preview} />
          )}
        </NavHoverFrame>
      </HoverCard>
      {!isControlled && <AdminAlertSheet open={internalOpen} onOpenChange={setInternalOpen} />}
    </>
  )
}
