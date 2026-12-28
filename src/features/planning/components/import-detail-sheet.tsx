'use client'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card } from '@/components/ui/card'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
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
  formatDateTimeId,
  formatNumberId,
  IMPORT_STATUS_LABELS,
  IMPORT_TYPE_LABELS
} from '@/shared/format'
import { useImportDetailQuery } from '../hooks/use-planning'

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function ImportDetailSheet({
  importId,
  committing,
  onClose,
  onCommit
}: {
  importId: string | null
  committing: boolean
  onClose: () => void
  onCommit: (id: string) => void
}) {
  const query = useImportDetailQuery(importId)
  const item = query.data

  return (
    <Sheet
      open={Boolean(importId)}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <SheetContent size="lg">
        <SheetHeader>
          <SheetTitle>{item?.originalFilename ?? 'Rincian berkas impor'}</SheetTitle>
          <SheetDescription>
            {item
              ? `${IMPORT_TYPE_LABELS[item.importType]} · ${formatDateTimeId(item.createdAt)}`
              : 'Memuat ringkasan hasil pemeriksaan berkas…'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-5 scroll-contain">
          {query.isPending ? (
            <DataLoadingState rows={3} />
          ) : query.isError || !item ? (
            <DataErrorState onRetry={() => void query.refetch()} />
          ) : (
            <div className="flex flex-col gap-4">
              <Card className="grid grid-cols-3 gap-2 rounded-2xl p-3.5 text-center">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Total Baris</span>
                  <span className="type-title type-numeric text-foreground">
                    {formatNumberId(item.totalRows)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Tersimpan</span>
                  <span className="type-title type-numeric text-foreground">
                    {formatNumberId(item.importedRows)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Gagal</span>
                  <span className="type-title type-numeric text-destructive">
                    {formatNumberId(item.failedRows)}
                  </span>
                </div>
              </Card>

              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground">
                  Ukuran berkas:{' '}
                  <strong className="text-foreground">{formatFileSize(item.fileSizeBytes)}</strong>
                </span>
                <Badge variant={item.status === 'failed' ? 'destructive' : 'secondary'}>
                  {IMPORT_STATUS_LABELS[item.status]}
                </Badge>
              </div>

              {item.errors.length === 0 ? (
                <DataEmptyState
                  title="Tidak ada kesalahan baris"
                  description="Semua baris pada berkas impor ini berhasil dibaca tanpa catatan error."
                  className="py-8"
                />
              ) : (
                <div className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    Catatan kesalahan ({item.errors.length})
                  </h3>
                  <ul className="flex flex-col gap-1.5">
                    {item.errors.map((err, idx) => (
                      <li key={`${err.row}-${idx}`}>
                        <Alert variant="destructive">
                          <AlertDescription className="py-2 text-xs">
                            <span className="type-mono font-semibold text-destructive">
                              Baris {err.row}:
                            </span>{' '}
                            {err.message}
                          </AlertDescription>
                        </Alert>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <SheetFooter>
          {item?.status === 'validated' && (
            <Button type="button" disabled={committing} onClick={() => onCommit(item.id)}>
              {committing ? 'Menyimpan…' : 'Simpan ke Toko'}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
