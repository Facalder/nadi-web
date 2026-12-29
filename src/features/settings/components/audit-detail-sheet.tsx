'use client'

import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { AUDIT_CATEGORY_LABELS, formatDateTimeId } from '@/shared/format'
import { formatAuditAction } from '@/shared/audit-labels'
import type { AuditLogItem } from '../types'

function formatJsonBlock(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

const EXECUTION_STATUS_LABELS: Record<string, string> = {
  success: 'Berhasil',
  succeeded: 'Berhasil',
  completed: 'Berhasil',
  failed: 'Gagal',
  error: 'Gagal',
  pending: 'Diproses',
  denied: 'Ditolak'
}

export function AuditDetailSheet({
  log,
  onClose
}: {
  log: AuditLogItem | null
  onClose: () => void
}) {
  return (
    <Sheet open={Boolean(log)} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" size="lg">
        <SheetHeader>
          <SheetTitle>{log ? formatAuditAction(log.action) : 'Detail aktivitas'}</SheetTitle>
          <SheetDescription>
            {log ? formatDateTimeId(log.occurredAt) : 'Rincian perubahan dan pelaku aktivitas.'}
          </SheetDescription>
        </SheetHeader>
        {log && (
          <SheetBody>
            <Card className="block gap-0 divide-y divide-border p-0 text-sm">
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-muted-foreground">Kategori</span>
                <Badge variant="secondary">{AUDIT_CATEGORY_LABELS[log.eventCategory]}</Badge>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-muted-foreground">Status</span>
                <span className="font-medium text-foreground">
                  {EXECUTION_STATUS_LABELS[log.executionStatus] ?? log.executionStatus}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-muted-foreground">Pelaku</span>
                <span className="text-right font-medium text-foreground">
                  {log.actorName ?? log.actorRole ?? 'Sistem'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="text-muted-foreground">Jabatan pelaku</span>
                <span className="text-right text-muted-foreground">
                  {log.actorRole ?? 'Sistem'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 px-4 py-2.5">
                <span className="text-xs text-muted-foreground">Data terkait</span>
                <span className="type-mono text-xs break-all text-foreground">
                  {log.entityType} · {log.entityId}
                </span>
              </div>
              {log.requestId && (
                <div className="flex flex-col gap-0.5 px-4 py-2.5">
                  <span className="text-xs text-muted-foreground">Nomor rujukan</span>
                  <span className="type-mono text-xs break-all text-muted-foreground">
                    {log.requestId}
                  </span>
                </div>
              )}
            </Card>
            {log.humanDiff !== null && log.humanDiff !== undefined && (
              <div className="flex flex-col gap-1.5">
                <span className="type-label">Ringkasan perubahan</span>
                <Card className="block gap-0 overflow-x-auto p-3">
                  <pre className="type-mono text-xs">{formatJsonBlock(log.humanDiff)}</pre>
                </Card>
              </div>
            )}
            {log.initialDraft !== null && log.initialDraft !== undefined && (
              <div className="flex flex-col gap-1.5">
                <span className="type-label">Rancangan awal</span>
                <Card className="block gap-0 overflow-x-auto p-3">
                  <pre className="type-mono text-xs">{formatJsonBlock(log.initialDraft)}</pre>
                </Card>
              </div>
            )}
          </SheetBody>
        )}
      </SheetContent>
    </Sheet>
  )
}
