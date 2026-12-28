'use client'

import Image from 'next/image'
import { ArrowCounterClockwiseIcon, ArrowSquareOutIcon, TrashIcon } from '@phosphor-icons/react'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { AspectRatio } from '@/components/ui/aspect-ratio'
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import type { TrashEntityType } from '@/shared/enums'
import { formatDateId, TRASH_ENTITY_LABELS } from '@/shared/format'
import { useTrashDetailQuery } from '../hooks/use-settings'
import type { TrashDetail, TrashEntry } from '../types'

function PreviewImage({ src, alt }: { src: string; alt: string }) {
  return (
    <AspectRatio
      ratio={1}
      className="w-full overflow-hidden rounded-xl border border-border bg-muted"
    >
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized
        sizes="(min-width: 640px) 32rem, 100vw"
        className="object-contain"
      />
    </AspectRatio>
  )
}

function PreviewTable({ table }: { table: NonNullable<TrashDetail['preview']['table']> }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <p className="text-sm text-muted-foreground">
        Menampilkan {table.rows.length} dari {table.totalRows} baris.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            {table.columns.map((column, index) => (
              <TableHead key={`${column}-${index}`}>{column}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {table.rows.map((row, rowIndex) => (
            <TableRow key={`${rowIndex}-${row.join('|')}`}>
              {table.columns.map((column, index) => (
                <TableCell key={`${column}-${index}`}>{row[index] ?? ''}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function PreviewContent({ detail }: { detail: TrashDetail }) {
  const { kind, fields, table, fileUrl } = detail.preview
  return (
    <>
      {kind === 'image' && fileUrl && <PreviewImage src={fileUrl} alt={detail.displayName} />}
      {kind === 'pdf' && fileUrl && (
        <Button
          variant="outline"
          nativeButton={false}
          render={<a href={fileUrl} target="_blank" rel="noopener noreferrer" />}
        >
          <ArrowSquareOutIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>Buka PDF di tab baru</span>
        </Button>
      )}
      {kind === 'table' && table && <PreviewTable table={table} />}
      {fields.length > 0 && (
        <dl className="flex flex-col divide-y divide-border">
          {fields.map((field) => (
            <div key={field.label} className="flex justify-between gap-4 py-2.5">
              <dt className="text-sm text-muted-foreground">{field.label}</dt>
              <dd className="min-w-0 text-right text-sm font-medium break-words text-foreground">
                {field.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {kind === 'fields' && fields.length === 0 && (
        <DataEmptyState
          title="Tidak ada rincian tambahan"
          description="Tidak ada rincian lain untuk data ini."
          className="py-8"
        />
      )}
      {detail.deletedByName && (
        <p className="text-sm text-muted-foreground">Dihapus oleh {detail.deletedByName}.</p>
      )}
    </>
  )
}

export function TrashPreviewSheet({
  entry,
  onClose,
  onRestore,
  onPurge
}: {
  entry: TrashEntry | null
  onClose: () => void
  onRestore: (entry: TrashEntry) => void
  onPurge: (entry: TrashEntry) => void
}) {
  const query = useTrashDetailQuery(entry?.id ?? null)
  const label = entry
    ? (TRASH_ENTITY_LABELS[entry.entityType as TrashEntityType] ?? entry.entityType)
    : ''

  return (
    <Sheet open={Boolean(entry)} onOpenChange={(next) => !next && onClose()}>
      <SheetContent side="right" size="lg">
        <SheetHeader>
          <SheetTitle className="break-words">{entry?.displayName}</SheetTitle>
          <SheetDescription>
            {entry &&
              `${label} · dihapus ${formatDateId(entry.deletedAt)} · disimpan sampai ${formatDateId(entry.purgeAfter)}`}
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
          {query.isError ? (
            <DataErrorState onRetry={() => void query.refetch()} />
          ) : query.data ? (
            <PreviewContent detail={query.data} />
          ) : (
            <DataLoadingState rows={3} />
          )}
        </div>
        {entry && (
          <SheetFooter className="flex-row flex-wrap justify-between gap-3">
            <Button type="button" variant="destructive" onClick={() => onPurge(entry)}>
              <TrashIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
              <span>Hapus Permanen</span>
            </Button>
            <Button type="button" onClick={() => onRestore(entry)}>
              <ArrowCounterClockwiseIcon
                weight="duotone"
                data-icon="inline-start"
                aria-hidden="true"
              />
              <span>Kembalikan</span>
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
