'use client'

import { InfoIcon } from '@phosphor-icons/react'
import { PageHeader } from '@/components/layout/page-header'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { formatDateTimeId } from '@/shared/format'
import { useSimulationsQuery } from '../hooks/use-approvals'

function SimulationList() {
  const query = useSimulationsQuery()
  if (query.isPending) return <DataLoadingState />
  if (query.isError) return <DataErrorState onRetry={() => void query.refetch()} />
  const items = query.data?.items ?? []
  if (items.length === 0) {
    return (
      <DataEmptyState
        title="Belum ada draf pesan pelanggan"
        description="Saat asisten menyiapkan pesan sapaan pelanggan, pratinjaunya akan muncul di sini tanpa mengirim WhatsApp sungguhan."
      />
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <Alert variant="info" role="status">
        <InfoIcon aria-hidden="true" />
        <AlertTitle>Mode simulasi aman</AlertTitle>
        <AlertDescription>
          Pesan di bawah hanya disimpan sebagai contoh. Aplikasi tidak mengirim pesan langsung ke
          nomor WhatsApp pelanggan.
        </AlertDescription>
      </Alert>
      {items.map((item) => (
        <div key={item.id} className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant="secondary">Simulasi WhatsApp</Badge>
            <span className="text-xs text-muted-foreground">
              {formatDateTimeId(item.createdAt)}
            </span>
          </div>
          <p className="mt-3 rounded-xl border border-border bg-popover p-4 text-[15px] leading-relaxed whitespace-pre-wrap text-foreground">
            {item.renderedMessage}
          </p>
        </div>
      ))}
    </div>
  )
}

export function CustomerMessagesView() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pesan Pelanggan"
        description="Contoh pesan sapaan yang disiapkan asisten untuk pelangganmu."
      />
      <SimulationList />
    </div>
  )
}
