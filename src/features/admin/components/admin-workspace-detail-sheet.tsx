'use client'

import { Card } from '@/components/ui/card'
import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetBody,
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

const RUN_STATUS_LABELS: Record<string, string> = {
  completed: 'Selesai',
  succeeded: 'Selesai',
  success: 'Selesai',
  failed: 'Gagal',
  running: 'Berjalan',
  pending: 'Menunggu',
  skipped: 'Dilewati'
}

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
          <span className="text-xs text-muted-foreground">Menu &amp; Bahan</span>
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
          <TableStatusBadge
            tone={detail.status === 'suspended' ? 'danger' : 'active'}
            label={WORKSPACE_STATUS_LABELS[detail.status]}
          />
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
          <span className="font-medium text-foreground">Pengaturan Asisten</span>
          <span className="text-xs text-muted-foreground">
            Jeda asisten: {detail.aiPolicy.killSwitchActive ? 'Aktif' : 'Nonaktif'} · Cek tiap{' '}
            {detail.aiPolicy.scanIntervalHours} jam
          </span>
          <span className="text-xs text-muted-foreground">
            Terakhir dicek: {formatDateTimeId(detail.aiPolicy.lastProactiveScanAt)}
          </span>
        </Card>
      )}

      {detail.productNamesSample.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-foreground">Contoh katalog</span>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {detail.productNamesSample.join(' · ')}
          </p>
        </div>
      )}

      {detail.recentAiRuns.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-foreground">Pemeriksaan terakhir</span>
          <Card className="block gap-0 divide-y divide-border p-0">
            <ul>
              {detail.recentAiRuns.slice(0, 5).map((run) => (
                <li
                  key={run.id}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                >
                  <span className="text-muted-foreground">{formatDateTimeId(run.createdAt)}</span>
                  <Badge variant={run.status === 'failed' ? 'destructive' : 'secondary'}>
                    {RUN_STATUS_LABELS[run.status] ?? run.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </Card>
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
      <SheetContent size="lg">
        <SheetHeader>
          <SheetTitle>{detail?.name ?? 'Detail toko'}</SheetTitle>
          <SheetDescription>
            {detail
              ? `${formatBusinessType(detail.businessType, detail.businessTypeLabel)} · ${detail.slug}`
              : 'Memuat detail toko…'}
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          {query.isPending ? (
            <DataLoadingState rows={4} />
          ) : query.isError || !detail ? (
            <DataErrorState onRetry={() => void query.refetch()} />
          ) : (
            <AdminDetailBody detail={detail} />
          )}
        </SheetBody>
        <SheetFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
