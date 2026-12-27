'use client'

import { WhatsappLogoIcon } from '@phosphor-icons/react'
import { cn } from 'cn'
import { PageHeader } from '@/components/layout/page-header'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuthMeQuery } from '@/features/auth'
import type { MessageSimulationStatus } from '@/shared/enums'
import { formatDateTimeId } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { useOpenMessageMutation, useSimulationsQuery } from '../hooks/use-approvals'
import type { MessageSimulationItem } from '../types'

const STATUS_LABELS: Record<MessageSimulationStatus, string> = {
  draft: 'Draf',
  opened: 'Dibuka di WhatsApp',
  simulated_sent: 'Contoh lama',
  cancelled: 'Dibatalkan'
}

function MessageCard({
  item,
  onOpen
}: {
  item: MessageSimulationItem
  onOpen: (id: string) => void
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">{item.customerName ?? 'Pelanggan'}</CardTitle>
        <Badge variant={item.status === 'draft' ? 'default' : 'secondary'}>
          {STATUS_LABELS[item.status]}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-2">
        <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-foreground">
          {item.renderedMessage}
        </p>
        <p className="text-xs text-muted-foreground">Dibuat {formatDateTimeId(item.createdAt)}</p>
      </CardContent>
      <CardFooter className="justify-end">
        {item.whatsappUrl ? (
          <a
            href={item.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: 'default' }))}
            onClick={() => onOpen(item.id)}
          >
            <WhatsappLogoIcon aria-hidden="true" data-icon="inline-start" />
            Buka WhatsApp
          </a>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nomornya tidak ada, atau pelanggan minta tidak dihubungi.
          </p>
        )}
      </CardFooter>
    </Card>
  )
}

function MessageList() {
  const query = useSimulationsQuery()
  const openMutation = useOpenMessageMutation()
  if (query.isPending) return <DataLoadingState />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />
  const items = query.data?.items ?? []
  if (items.length === 0) {
    return (
      <DataEmptyState
        title="Belum ada pesan"
        description="Pesan untuk pelanggan yang lama tidak datang muncul di sini setelah kamu setujui."
      />
    )
  }
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <MessageCard key={item.id} item={item} onOpen={(id) => openMutation.mutate(id)} />
      ))}
    </div>
  )
}

export function CustomerMessagesView() {
  const auth = useAuthMeQuery(true)
  const permissions = auth.data?.activeWorkspace?.effectivePermissions ?? []

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pesan Pelanggan"
        description="Pesan tidak terkirim sendiri. Buka di WhatsApp, lalu kirim dari HP kamu."
      />
      {auth.isPending ? (
        <DataLoadingState />
      ) : hasPermission(permissions, 'customers:read') ? (
        <MessageList />
      ) : (
        <DataEmptyState
          title="Halaman ini berisi data pelanggan"
          description="Minta pemilik toko memberi izin melihat pelanggan."
        />
      )}
    </div>
  )
}
