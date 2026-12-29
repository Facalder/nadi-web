'use client'

import Link from 'next/link'
import { CheckCircleIcon, PulseIcon, WarningCircleIcon, WrenchIcon } from '@phosphor-icons/react'
import { DataEmptyState } from '@/components/layout/state-views'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { formatNumberId } from '@/shared/format'
import { INCIDENT_SCOPE_LABELS, INCIDENT_SEVERITY_LABELS } from '@/shared/monitoring-labels'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'
import type { IncidentDto, MonitoringOverviewDto } from '../types'
import { INCIDENT_ICONS, SEVERITY_ICON_CLASSES } from './incident-visuals'
import { TimeAgo } from './time-ago'

const PREVIEW_LIMIT = 3

function describeCounts(attention: MonitoringOverviewDto['attention']): string {
  const parts = [
    attention.critical > 0 ? `${formatNumberId(attention.critical)} kritis` : null,
    attention.warning > 0 ? `${formatNumberId(attention.warning)} perlu dicek` : null,
    attention.info > 0 ? `${formatNumberId(attention.info)} catatan` : null,
    attention.acknowledged > 0 ? `${formatNumberId(attention.acknowledged)} ditangani` : null
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' · ') : 'Tidak ada masalah terbuka'
}

function WatchLateAlert({ lastRunAt }: { lastRunAt: string | null }) {
  return (
    <Alert variant="destructive" role="status">
      <WarningCircleIcon weight="duotone" aria-hidden="true" />
      <AlertTitle>
        {lastRunAt ? 'Pemeriksaan otomatis terlambat' : 'Pemeriksaan otomatis belum berjalan'}
      </AlertTitle>
      <AlertDescription>
        {lastRunAt ? (
          <>
            Terakhir berjalan <TimeAgo value={lastRunAt} />. Masalah baru dan email pemberitahuan
            ikut tertunda.
          </>
        ) : (
          'Masalah baru dan email pemberitahuan belum terpantau. Periksa jadwal otomatis di server.'
        )}
      </AlertDescription>
      <AlertAction>
        <Button variant="outline" nativeButton={false} render={<Link href={ROUTES.ADMIN_SYSTEM} />}>
          Cek Sistem
        </Button>
      </AlertAction>
    </Alert>
  )
}

function PriorityIncidentRow({
  incident,
  onSelect
}: {
  incident: IncidentDto
  onSelect: (incident: IncidentDto) => void
}) {
  const Icon = INCIDENT_ICONS[incident.kind]
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg',
            SEVERITY_ICON_CLASSES[incident.severity]
          )}
        >
          <Icon weight="duotone" className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-heading text-sm font-semibold text-foreground">{incident.title}</p>
          <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">
              {INCIDENT_SEVERITY_LABELS[incident.severity]}
            </span>
            {' · '}
            {incident.summary}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {INCIDENT_SCOPE_LABELS[incident.scope]} · Muncul <TimeAgo value={incident.openedAt} />
          </p>
        </div>
      </div>
      <Button type="button" variant="outline" onClick={() => onSelect(incident)}>
        Tinjau
      </Button>
    </li>
  )
}

function PlatformSummaryCard({ overview }: { overview: MonitoringOverviewDto }) {
  const { attention, summary, watch } = overview
  const openCount = attention.critical + attention.warning + attention.info
  const isCalm = openCount === 0 && !watch.isLate

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ringkasan pengawas</CardTitle>
        <CardDescription>
          {summary.source === 'ai' ? 'Diringkas AI' : 'Ringkasan otomatis'} ·{' '}
          {watch.lastRunAt ? (
            <>
              diperiksa <TimeAgo value={watch.lastRunAt} />
            </>
          ) : (
            'belum pernah diperiksa'
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-start gap-2.5">
          {isCalm && (
            <CheckCircleIcon
              weight="duotone"
              className="mt-0.5 size-5 shrink-0 text-success"
              aria-hidden="true"
            />
          )}
          <p className="text-sm leading-relaxed text-pretty text-foreground">{summary.text}</p>
        </div>
        <p className="text-xs text-muted-foreground">{describeCounts(attention)}</p>
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        <Link href={ROUTES.ADMIN_SYSTEM} className={cn(buttonVariants({ variant: 'outline' }))}>
          <PulseIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>Kesehatan Sistem</span>
        </Link>
        <Link href={ROUTES.ADMIN_CONTROLS} className={cn(buttonVariants({ variant: 'ghost' }))}>
          <WrenchIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>Kontrol Platform</span>
        </Link>
      </CardFooter>
    </Card>
  )
}

export function AdminAttentionPanel({
  overview,
  onSelectIncident
}: {
  overview: MonitoringOverviewDto
  onSelectIncident: (incident: IncidentDto) => void
}) {
  const { attention, incidents, watch } = overview
  const openCount = attention.critical + attention.warning + attention.info
  const preview = incidents.slice(0, PREVIEW_LIMIT)

  return (
    <div className="flex flex-col gap-6">
      {watch.isLate && <WatchLateAlert lastRunAt={watch.lastRunAt} />}
      <div className="grid grid-cols-1 items-start gap-6 @4xl/main:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <section aria-labelledby="admin-attention-title" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="admin-attention-title" className="type-title text-foreground">
              Perlu dicek hari ini
            </h2>
            <Link
              href={ROUTES.ADMIN_MONITORING}
              className={cn(buttonVariants({ variant: 'ghost' }))}
            >
              Semua masalah
              {openCount > preview.length ? ` (${formatNumberId(openCount)})` : ''}
            </Link>
          </div>
          {preview.length === 0 ? (
            <DataEmptyState
              title="Semua layanan dan toko berjalan normal"
              description="Belum ada masalah terbuka yang perlu ditindaklanjuti."
            />
          ) : (
            <Card className="block gap-0 overflow-hidden rounded-2xl p-0">
              <ul className="flex flex-col divide-y divide-border">
                {preview.map((incident) => (
                  <PriorityIncidentRow
                    key={incident.id}
                    incident={incident}
                    onSelect={onSelectIncident}
                  />
                ))}
              </ul>
            </Card>
          )}
        </section>
        <PlatformSummaryCard overview={overview} />
      </div>
    </div>
  )
}
