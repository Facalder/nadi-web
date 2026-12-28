'use client'

import { DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatIdr } from '@/shared/format'
import type { CustomerScoreDto, SupplierScoreDto } from '@/shared/screening'
import type { useProposeFinding } from '../hooks/use-screening'

export function SupplierScores({ suppliers }: { suppliers: readonly SupplierScoreDto[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Penilaian pemasok</CardTitle>
        <CardDescription>Dari harga, jarak, lama kirim, dan riwayat pesanan.</CardDescription>
      </CardHeader>
      <CardContent>
        {suppliers.length === 0 ? (
          <DataEmptyState
            title="Belum ada pemasok tersimpan"
            description="Tambahkan pemasok di menu Pemasok agar penilaian tampil di sini."
            className="py-8"
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {suppliers.map((item) => (
              <li key={item.supplierId} className="flex items-center justify-between gap-3 py-3">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium text-foreground">{item.name}</span>
                  <span className="text-xs text-muted-foreground">{item.reasons.join(' · ')}</span>
                </span>
                <span className="type-numeric shrink-0 text-sm font-semibold text-foreground">
                  {item.score}
                  <span className="font-normal text-muted-foreground">/100</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

export function CustomerScores({
  customers,
  canPropose,
  proposal
}: {
  customers: readonly CustomerScoreDto[]
  canPropose: boolean
  proposal: ReturnType<typeof useProposeFinding>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pelanggan</CardTitle>
        <CardDescription>Belanja 180 hari terakhir, dari nilai terbesar.</CardDescription>
      </CardHeader>
      <CardContent>
        {customers.length === 0 ? (
          <DataEmptyState
            title="Belum ada belanja pelanggan"
            description="Belum ada belanja yang tercatat atas nama pelanggan."
            className="py-8"
          />
        ) : (
          <ul className="flex max-h-96 flex-col divide-y divide-border overflow-y-auto">
            {customers.map((item) => (
              <li
                key={item.customerId}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{item.name}</span>
                    <Badge variant="secondary">{item.segment}</Badge>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {item.visits}× belanja · {formatIdr(item.spentIdr)} · terakhir{' '}
                    {item.daysSinceVisit} hari lalu
                  </span>
                </span>
                {item.findingId && canPropose && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={proposal.pending || proposal.sentIds.includes(item.findingId)}
                    onClick={() => proposal.propose(item.findingId!)}
                  >
                    {proposal.sentIds.includes(item.findingId) ? 'Terkirim' : 'Siapkan sapaan'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
