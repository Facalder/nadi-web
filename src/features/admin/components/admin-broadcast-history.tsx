'use client'

import { useState } from 'react'
import { CopySimpleIcon } from '@phosphor-icons/react'
import { TableStatusBadge, type TableStatusTone } from '@/components/layout/owner-table-cells'
import { ConfirmActionDialog, DataEmptyState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { formatDateTimeId, formatNumberId } from '@/shared/format'
import { useBroadcastMutations } from '../hooks/use-broadcasts'
import type { BroadcastDto } from '../types'
import { BROADCAST_KIND_LABELS, describeDelay } from './broadcast-copy'

const STATUS_VIEW: Record<BroadcastDto['status'], { tone: TableStatusTone; label: string }> = {
  sending: { tone: 'info', label: 'Mengirim' },
  completed: { tone: 'active', label: 'Selesai' },
  cancelled: { tone: 'muted', label: 'Dihentikan' }
}

function BroadcastHistoryItem({
  item,
  onStop,
  onReuse
}: {
  item: BroadcastDto
  onStop: () => void
  onReuse: () => void
}) {
  const status = STATUS_VIEW[item.status]
  const delay = describeDelay(item)
  const processed = item.recipientCount - item.waitingCount
  const result = [
    `${formatNumberId(item.sentCount)} dari ${formatNumberId(item.recipientCount)} terkirim`,
    item.failedCount > 0 ? `${formatNumberId(item.failedCount)} gagal` : null,
    item.skippedCount > 0 ? `${formatNumberId(item.skippedCount)} dilewati` : null
  ].filter(Boolean)

  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-sm font-medium break-words text-foreground">{item.subject}</h3>
        <TableStatusBadge tone={status.tone} label={status.label} className="shrink-0" />
      </div>
      <p className="text-xs text-muted-foreground">
        {BROADCAST_KIND_LABELS[item.kind]} · {formatDateTimeId(item.createdAt)}
      </p>
      <p className="text-xs text-muted-foreground tabular-nums">{result.join(' · ')}</p>
      {item.status === 'sending' && (
        <div className="mt-1 flex flex-col gap-2">
          <Progress
            aria-label={`Kemajuan pengiriman ${item.subject}`}
            value={processed}
            max={Math.max(1, item.recipientCount)}
          />
          {delay && <p className="text-xs text-foreground">{delay}</p>}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <Button type="button" variant="outline" onClick={onReuse}>
          <CopySimpleIcon data-icon="inline-start" aria-hidden="true" />
          <span>Pakai Ulang</span>
        </Button>
        {item.status === 'sending' && (
          <Button type="button" variant="outline" onClick={onStop}>
            Hentikan Sisa Pengiriman
          </Button>
        )}
      </div>
    </li>
  )
}

export function AdminBroadcastHistory({
  items,
  onReuse
}: {
  items: readonly BroadcastDto[]
  onReuse: (item: BroadcastDto) => void
}) {
  const [stopTarget, setStopTarget] = useState<BroadcastDto | null>(null)
  const { cancel } = useBroadcastMutations()

  return (
    <Card>
      <CardHeader>
        <CardTitle>Riwayat Pengiriman</CardTitle>
        <CardDescription>
          {items.length > 0
            ? `${formatNumberId(items.length)} kiriman terakhir. Gunakan Pakai Ulang untuk menyalin isinya.`
            : 'Email yang kamu kirim ke pemilik toko akan tercatat di sini.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <DataEmptyState
            title="Belum ada email terkirim"
            description="Setelah email dikirim, status dan hasil pengirimannya tampil di sini."
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {items.map((item) => (
              <BroadcastHistoryItem
                key={item.id}
                item={item}
                onStop={() => setStopTarget(item)}
                onReuse={() => onReuse(item)}
              />
            ))}
          </ul>
        )}
      </CardContent>
      <ConfirmActionDialog
        open={Boolean(stopTarget)}
        onOpenChange={(next) => {
          if (!next) setStopTarget(null)
        }}
        title="Hentikan sisa pengiriman?"
        description="Pemilik yang belum menerima email ini tidak akan dikirimi. Email yang sudah terkirim tidak bisa ditarik."
        confirmLabel="Hentikan Pengiriman"
        destructive
        pending={cancel.isPending}
        onConfirm={() => {
          if (!stopTarget) return
          cancel.mutate(stopTarget.id, { onSuccess: () => setStopTarget(null) })
        }}
      />
    </Card>
  )
}
