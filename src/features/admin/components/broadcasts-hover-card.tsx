'use client'

import Link from 'next/link'
import { useState } from 'react'
import { EnvelopeSimpleIcon } from '@phosphor-icons/react'
import type { TableStatusTone } from '@/components/layout/owner-table-cells'
import { DataErrorState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNumberId } from '@/shared/format'
import { ROUTES } from '@/shared/routes'
import { useBroadcastOverviewQuery } from '../hooks/use-broadcasts'
import {
  NavHoverDot,
  NavHoverFrame,
  NavHoverMetricGrid,
  type NavHoverMetric
} from '@/components/layout/nav-hover-shell'
import { TimeAgo } from './time-ago'

export function BroadcastsHoverCard() {
  const [open, setOpen] = useState(false)
  const query = useBroadcastOverviewQuery(open, true)
  const latest = query.data?.items[0]
  const sending = Boolean(query.data?.items.some((item) => item.status === 'sending'))
  const hasFailed = Boolean(latest && latest.failedCount > 0)
  const tone: TableStatusTone = !query.data
    ? 'muted'
    : sending
      ? 'info'
      : hasFailed
        ? 'danger'
        : 'active'
  const badgeLabel = sending ? 'Mengirim' : hasFailed ? 'Ada gagal' : latest ? 'Terkirim' : 'Siap'
  const audience = query.data?.audience
  const metrics: NavHoverMetric[] = [
    {
      label: 'Pemeliharaan',
      value: audience ? `${formatNumberId(audience.maintenance)}` : '…',
      detail: 'Pemilik penerima'
    },
    {
      label: 'Info layanan',
      value: audience ? `${formatNumberId(audience.service_info)}` : '…',
      detail: 'Pemilik penerima'
    },
    {
      label: 'Pembaruan',
      value: audience ? `${formatNumberId(audience.product_update)}` : '…',
      detail: 'Pemilik penerima'
    },
    {
      label: 'Kiriman terakhir',
      value: query.isPending
        ? '…'
        : latest
          ? `${formatNumberId(latest.sentCount)}/${formatNumberId(latest.recipientCount)}`
          : 'Belum ada',
      detail:
        latest && latest.failedCount > 0
          ? `${formatNumberId(latest.failedCount)} gagal`
          : latest
            ? 'Terkirim'
            : 'Riwayat kosong',
      tone: hasFailed ? 'danger' : 'default'
    }
  ]

  return (
    <HoverCard open={open} onOpenChange={setOpen}>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            variant="outline"
            size="icon"
            nativeButton={false}
            aria-label="Email Pemilik"
            className="relative hidden @4xl/header:inline-flex"
            render={<Link href={ROUTES.ADMIN_BROADCASTS} />}
          />
        }
      >
        <EnvelopeSimpleIcon weight="duotone" aria-hidden="true" />
        <NavHoverDot tone={tone} />
      </HoverCardTrigger>
      <NavHoverFrame
        title="Email Pemilik"
        subtitle={
          query.isPending ? (
            'Memuat ringkasan pengiriman…'
          ) : latest ? (
            <>
              Terakhir <TimeAgo value={latest.createdAt} />
            </>
          ) : (
            'Belum ada email dikirim'
          )
        }
        badge={query.data ? { tone, label: badgeLabel } : null}
        footer="Klik tombol untuk menulis atau melihat riwayat email"
      >
        {query.isError ? (
          <DataErrorState
            message="Ringkasan email pemilik belum bisa dimuat."
            onRetry={() => void query.refetch()}
          />
        ) : query.isPending ? (
          <Skeleton className="h-28 w-full rounded-lg" />
        ) : (
          <NavHoverMetricGrid metrics={metrics} />
        )}
      </NavHoverFrame>
    </HoverCard>
  )
}
