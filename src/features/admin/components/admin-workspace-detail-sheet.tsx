'use client'

import { Item } from '@/components/ui/item'
import { Card } from '@/components/ui/card'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import {
  formatBusinessType,
  formatDateTimeId,
  formatNumberId,
  WORKSPACE_STATUS_LABELS
} from '@/shared/format'
import { useAdminWorkspaceDetailQuery } from '../hooks/use-admin'
import type { AdminWorkspaceDetail } from '../types'

function AdminDetailBody({ detail }: { detail: AdminWorkspaceDetail }) {
  return (
    <div className="flex flex-col gap-4">
      <Card className="grid grid-cols-3 gap-2 rounded-2xl p-3.5 text-center">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Anggota</span>
          <span className="type-title type-numeric text-foreground">
            {formatNumberId(detail.membersCount)}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Produk</span>
          <span className="type-title type-numeric text-foreground">
            {formatNumberId(detail.productsCount)}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Transaksi</span>
          <span className="type-title type-numeric text-foreground">
            {formatNumberId(detail.transactionsCount)}
          </span>
        </div>
      </Card>

      <Card className="flex flex-col gap-2 rounded-2xl p-4 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Status</span>
          <Badge variant={detail.status === 'suspended' ? 'destructive' : 'default'}>
            {WORKSPACE_STATUS_LABELS[detail.status]}
          </Badge>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Pemilik</span>
          <span className="type-mono text-xs text-foreground">{detail.ownerEmail}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Zona waktu</span>
          <span className="text-foreground">{detail.timezone}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">Dibuat</span>
          <span className="text-foreground">{formatDateTimeId(detail.createdAt)}</span>
        </div>
        {detail.suspendedReason && (
          <Alert variant="destructive" role="status" className="mt-1">
            <WarningCircleIcon aria-hidden="true" />
            <AlertTitle>Alasan nonaktif</AlertTitle>
            <AlertDescription>{detail.suspendedReason}</AlertDescription>
          </Alert>
        )}
      </Card>

      {detail.aiPolicy && (
        <Card className="flex flex-col gap-1.5 rounded-2xl p-4 text-sm">
          <span className="font-medium text-foreground">Kebijakan Asisten</span>
          <span className="text-xs text-muted-foreground">
            Kill-switch: {detail.aiPolicy.killSwitchActive ? 'Aktif' : 'Mati'} · Interval cek:{' '}
            {detail.aiPolicy.scanIntervalHours} jam
          </span>
          <span className="text-xs text-muted-foreground">
            Cek terakhir: {formatDateTimeId(detail.aiPolicy.lastProactiveScanAt)}
          </span>
        </Card>
      )}

      {detail.productNamesSample.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">Contoh katalog</span>
          <div className="flex flex-wrap gap-1.5">
            {detail.productNamesSample.map((name) => (
              <Badge key={name} variant="secondary">
                {name}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {detail.recentAiRuns.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">Pemeriksaan terakhir</span>
          <ul className="flex flex-col gap-1.5">
            {detail.recentAiRuns.slice(0, 5).map((run) => (
              <Item
                variant="outline"
                render={<li />}
                key={run.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs flex-nowrap"
              >
                <span className="text-muted-foreground">{formatDateTimeId(run.createdAt)}</span>
                <Badge variant={run.status === 'failed' ? 'destructive' : 'secondary'}>
                  {run.status}
                </Badge>
              </Item>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export function AdminWorkspaceDetailSheet({
  workspaceId,
  onClose
}: {
  workspaceId: string | null
  onClose: () => void
}) {
  const query = useAdminWorkspaceDetailQuery(workspaceId)
  const detail = query.data

  return (
    <Sheet
      open={Boolean(workspaceId)}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <SheetContent className="flex flex-col sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{detail?.name ?? 'Detail toko'}</SheetTitle>
          <SheetDescription>
            {detail
              ? `${formatBusinessType(detail.businessType, detail.businessTypeLabel)} · ${detail.slug}`
              : 'Memuat data operasional toko…'}
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-4 scroll-contain">
          {query.isPending ? (
            <DataLoadingState rows={4} />
          ) : query.isError || !detail ? (
            <DataErrorState onRetry={() => void query.refetch()} />
          ) : (
            <AdminDetailBody detail={detail} />
          )}
        </div>
        <SheetFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
