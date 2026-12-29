'use client'

import Link from 'next/link'
import type { MouseEvent } from 'react'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { Item, ItemContent, ItemMedia } from '@/components/ui/item'
import { INCIDENT_SCOPE_LABELS, INCIDENT_SEVERITY_LABELS } from '@/shared/monitoring-labels'
import { cn } from 'cn'
import { useIncidentSeenTracker } from '../hooks/use-incident-seen'
import { incidentHref } from '../incident-links'
import type { IncidentDto } from '../types'
import { INCIDENT_ICONS, SEVERITY_ICON_CLASSES, SEVERITY_TONES } from './incident-visuals'
import { TimeAgo } from './time-ago'

function isPlainClick(event: MouseEvent): boolean {
  return !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0
}

function IncidentMeta({ incident }: { incident: IncidentDto }) {
  return (
    <span className="text-xs text-muted-foreground">
      {INCIDENT_SCOPE_LABELS[incident.scope]} ·{' '}
      {incident.status === 'resolved' && incident.resolvedAt ? (
        <>
          Pulih <TimeAgo value={incident.resolvedAt} />
        </>
      ) : (
        <>
          Muncul <TimeAgo value={incident.openedAt} />
        </>
      )}
      {incident.status === 'acknowledged' && incident.acknowledgedByName
        ? ` · Ditangani ${incident.acknowledgedByName}`
        : ''}
    </span>
  )
}

function IncidentRow({
  incident,
  onSelect
}: {
  incident: IncidentDto
  onSelect?: (incidentId: string) => void
}) {
  const Icon = INCIDENT_ICONS[incident.kind]
  const resolved = incident.status === 'resolved'
  const isNew = !incident.seen && incident.status === 'open'
  return (
    <li data-incident-id={incident.id}>
      <Item
        variant="outline"
        className="flex-nowrap items-start gap-3.5 p-4 active:bg-muted/60"
        render={
          <Link
            href={incidentHref(incident.id)}
            onClick={(event) => {
              if (!onSelect || !isPlainClick(event)) return
              event.preventDefault()
              onSelect(incident.id)
            }}
          />
        }
      >
        <ItemMedia
          variant="icon"
          className={cn(
            'size-9 rounded-lg [&_svg]:size-5',
            resolved ? 'bg-success/10 text-success' : SEVERITY_ICON_CLASSES[incident.severity]
          )}
        >
          <Icon weight="duotone" aria-hidden="true" />
        </ItemMedia>
        <ItemContent className="min-w-0">
          <span className="flex items-start justify-between gap-3">
            <span
              className={cn('min-w-0 text-sm text-pretty', isNew ? 'font-semibold' : 'font-medium')}
            >
              {isNew && <span className="sr-only">Baru: </span>}
              {incident.title}
            </span>
            <TableStatusBadge
              tone={resolved ? 'active' : SEVERITY_TONES[incident.severity]}
              label={resolved ? 'Pulih' : INCIDENT_SEVERITY_LABELS[incident.severity]}
              className="shrink-0"
            />
          </span>
          <span className="line-clamp-2 text-sm text-muted-foreground">{incident.summary}</span>
          <IncidentMeta incident={incident} />
        </ItemContent>
      </Item>
    </li>
  )
}

export function IncidentList({
  incidents,
  label,
  onSelect
}: {
  incidents: readonly IncidentDto[]
  label: string
  onSelect?: (incidentId: string) => void
}) {
  const listRef = useIncidentSeenTracker(incidents)
  return (
    <ul ref={listRef} aria-label={label} className="flex flex-col gap-2.5">
      {incidents.map((incident) => (
        <IncidentRow key={incident.id} incident={incident} onSelect={onSelect} />
      ))}
    </ul>
  )
}
