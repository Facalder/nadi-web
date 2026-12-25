'use client'

import { Badge } from '@/components/ui/badge'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { AUDIT_CATEGORY_LABELS, formatDateTimeId } from '@/shared/format'
import { formatAuditAction } from '@/shared/rbac-labels'
import type { AuditLogItem } from '../types'

function formatJsonBlock(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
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
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{log ? formatAuditAction(log.action) : 'Detail aktivitas'}</SheetTitle>
          <SheetDescription>
            {log ? formatDateTimeId(log.occurredAt) : 'Informasi lengkap catatan aktivitas'}
          </SheetDescription>
        </SheetHeader>
        {log && (
          <div className="flex flex-col gap-4 px-4 pb-6 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Kategori</span>
                <div>
                  <Badge variant="secondary">{AUDIT_CATEGORY_LABELS[log.eventCategory]}</Badge>
                </div>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Status</span>
                <span className="font-medium text-foreground">{log.executionStatus}</span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Pelaku</span>
                <span className="font-medium text-foreground">
                  {log.actorName ?? log.actorRole ?? 'Sistem'}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Jabatan pelaku</span>
                <span className="text-muted-foreground">{log.actorRole ?? 'Sistem'}</span>
              </div>
              <div className="col-span-2 flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Entitas</span>
                <span className="type-mono text-xs break-all text-foreground">
                  {log.entityType} · {log.entityId}
                </span>
              </div>
              {log.requestId && (
                <div className="col-span-2 flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Kode referensi</span>
                  <span className="type-mono text-xs break-all text-muted-foreground">
                    {log.requestId}
                  </span>
                </div>
              )}
            </div>
            {log.humanDiff !== null && log.humanDiff !== undefined && (
              <div className="flex flex-col gap-1.5">
                <span className="type-label">Ringkasan perubahan</span>
                <pre className="type-mono overflow-x-auto rounded-xl border border-border bg-card p-3 text-xs text-foreground">
                  {formatJsonBlock(log.humanDiff)}
                </pre>
              </div>
            )}
            {log.initialDraft !== null && log.initialDraft !== undefined && (
              <div className="flex flex-col gap-1.5">
                <span className="type-label">Draf awal</span>
                <pre className="type-mono overflow-x-auto rounded-xl border border-border bg-card p-3 text-xs text-foreground">
                  {formatJsonBlock(log.initialDraft)}
                </pre>
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
