'use client'

import { TableStatusBadge } from '@/components/layout/owner-table-cells'
import { DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Panel } from '@/components/ui/panel'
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
  skipped: 'Dilewati',
  skipped_no_changes: 'Tidak ada perubahan',
  halted_kill_switch: 'Dijeda'
}

function AdminDetailBody({ detail }: { detail: AdminWorkspaceDetail }) {
  return (
    <div className="flex flex-col gap-5">
      <Panel variant="muted" className="grid grid-cols-3 gap-px bg-border text-center">
        <div className="flex flex-col gap-0.5 bg-card p-3.5">
          <span className="text-xs text-muted-foreground">Anggota</span>
          <span className="type-title type-numeric text-foreground">
            {formatNumberId(detail.membersCount)}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 bg-card p-3.5">
          <span className="text-xs text-muted-foreground">Menu &amp; Bahan</span>
          <span className="type-title type-numeric text-foreground">
            {formatNumberId(detail.productsCount)}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 bg-card p-3.5">
          <span className="text-xs text-muted-foreground">Transaksi</span>
          <span className="type-title type-numeric text-foreground">
            {formatNumberId(detail.transactionsCount)}
          </span>
        </div>
      </Panel>

      {detail.suspendedReason && (
        <Alert variant="destructive" role="status">
          <WarningCircleIcon aria-hidden="true" />
          <AlertTitle>Alasan nonaktif</AlertTitle>
          <AlertDescription>{detail.suspendedReason}</AlertDescription>
        </Alert>
      )}

      <Card className="block gap-0 p-0 text-sm">
        <dl className="divide-y divide-border">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <dt className="text-muted-foreground">Status</dt>
            <dd>
              <TableStatusBadge
                tone={detail.status === 'suspended' ? 'danger' : 'active'}
                label={WORKSPACE_STATUS_LABELS[detail.status]}
              />
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <dt className="text-muted-foreground">Pemilik</dt>
            <dd className="text-right text-foreground">{detail.ownerEmail}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <dt className="text-muted-foreground">Zona waktu</dt>
            <dd className="text-right text-foreground">{detail.timezone}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <dt className="text-muted-foreground">Dibuat</dt>
            <dd className="text-right text-foreground">{formatDateTimeId(detail.createdAt)}</dd>
          </div>
          {detail.aiPolicy && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5">
              <dt className="text-muted-foreground">Asisten AI</dt>
              <dd className="text-right text-foreground">
                {detail.aiPolicy.killSwitchActive ? 'Dijeda' : 'Aktif'} · tiap{' '}
                {detail.aiPolicy.scanIntervalHours} jam
              </dd>
            </div>
          )}
        </dl>
      </Card>

      {detail.productNamesSample.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-foreground">Contoh katalog</span>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {detail.productNamesSample.join(' · ')}
          </p>
        </div>
      )}

      {detail.recentAiRuns.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-foreground">Pemeriksaan terakhir</span>
          <Card className="block gap-0 p-0">
            <ul className="divide-y divide-border">
              {detail.recentAiRuns.slice(0, 5).map((run) => (
                <li
                  key={run.id}
                  className="flex items-center justify-between gap-2 px-4 py-2.5 text-xs"
                >
                  <span className="text-muted-foreground">{formatDateTimeId(run.createdAt)}</span>
                  <TableStatusBadge
                    tone={run.status === 'failed' ? 'danger' : 'active'}
                    label={RUN_STATUS_LABELS[run.status] ?? run.status}
                  />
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
