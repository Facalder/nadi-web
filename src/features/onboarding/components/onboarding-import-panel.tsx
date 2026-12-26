'use client'

import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { toast } from '@/lib/toast'
import {
  CheckCircleIcon,
  DownloadSimpleIcon,
  FileCsvIcon,
  InfoIcon,
  TrashIcon,
  UploadSimpleIcon,
  WarningIcon
} from '@phosphor-icons/react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import {
  downloadImportTemplate,
  readImportFile
} from '@/features/onboarding/components/onboarding-import-helpers'
import { formatFileSize } from '@/features/onboarding/components/onboarding-preview'
import type { ImportFilePreview, OnboardingDraft } from '@/features/onboarding/types'
import { cn } from 'cn'

function ImportPreviewCard({
  preview,
  onClear
}: {
  preview: ImportFilePreview
  onClear: () => void
}) {
  return (
    <div className="ui-reveal-enter overflow-hidden rounded-xl border border-border bg-popover">
      <div className="flex items-center justify-between gap-3 border-b border-border bg-[var(--surface-footer)] px-3.5 py-2.5 text-sm">
        <span className="inline-flex min-w-0 items-center gap-2 font-medium text-foreground">
          <FileCsvIcon
            weight="duotone"
            className="size-4 shrink-0 text-primary dark:text-[#7daeff]"
            aria-hidden="true"
          />
          <span className="truncate">{preview.fileName}</span>
        </span>
        <div className="flex shrink-0 items-center gap-2 text-[13px] text-muted-foreground">
          <span className="type-numeric">
            {preview.rowCount !== null
              ? `${preview.rowCount} baris`
              : formatFileSize(preview.sizeBytes)}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Hapus berkas pilihan"
            onClick={onClear}
          >
            <TrashIcon aria-hidden="true" />
          </Button>
        </div>
      </div>

      {preview.sampleRows.length > 0 && (
        <ul className="divide-y divide-border px-3.5 text-sm">
          {preview.sampleRows.map((row, index) => (
            <li
              key={`${row.name}-${index}`}
              className="flex items-center justify-between gap-3 py-2"
            >
              <span className="truncate text-foreground">{row.name}</span>
              <span className="type-numeric shrink-0 text-[13px] text-muted-foreground">
                {row.price} · Stok {row.stock}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ImportDropzone({
  fileInputRef,
  hasPreview,
  onProcessFile
}: {
  fileInputRef: React.RefObject<HTMLInputElement | null>
  hasPreview: boolean
  onProcessFile: (file: File) => Promise<void>
}) {
  const dragDepthRef = useRef(0)
  const [dragging, setDragging] = useState(false)

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setDragging(false)
  }

  async function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    dragDepthRef.current = 0
    setDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) await onProcessFile(file)
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) await onProcessFile(file)
  }

  return (
    <div
      onDragEnter={(event) => {
        event.preventDefault()
        dragDepthRef.current += 1
        setDragging(true)
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={handleDragLeave}
      onDrop={(event) => void handleDrop(event)}
      className={cn(
        'flex flex-col gap-2 rounded-xl border p-3.5 transition-[border-color,background-color] duration-150',
        dragging
          ? 'border-dashed border-primary bg-primary/[0.06] dark:bg-primary/15'
          : 'border-border bg-popover'
      )}
    >
      <span className="text-[13px] font-semibold text-foreground">2. Pilih atau tarik berkas</span>
      <p className="text-[13px] text-muted-foreground">
        {dragging
          ? 'Lepaskan berkas di sini untuk memproses.'
          : 'Terima format Excel (.xlsx) atau CSV hingga 5 MB.'}
      </p>
      <Input
        ref={fileInputRef}
        name="importFile"
        type="file"
        autoComplete="off"
        placeholder="Pilih berkas…"
        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(event) => void handleFileChange(event)}
      />
      <Button
        type="button"
        variant="outline"
        className="mt-auto w-full"
        onClick={() => fileInputRef.current?.click()}
      >
        <UploadSimpleIcon data-icon="inline-start" aria-hidden="true" />
        {hasPreview ? 'Ganti berkas' : 'Pilih berkas'}
      </Button>
    </div>
  )
}

export function ImportPanel({
  draft,
  needsReupload = false,
  reuploadFileName = null,
  uploadedImportId = null,
  onChange
}: {
  draft: OnboardingDraft
  needsReupload?: boolean
  reuploadFileName?: string | null
  uploadedImportId?: string | null
  onChange: (patch: Partial<OnboardingDraft>) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | undefined>()
  const [statusMessage, setStatusMessage] = useState('')
  const preview = draft.importPreview

  async function processFile(file: File) {
    setError(undefined)
    const result = await readImportFile(file)
    if (result.error || !result.preview) {
      setStatusMessage('')
      setError(result.error)
      return
    }
    onChange({ importPreview: result.preview, importFile: file })
    const message = `Berkas ${result.preview.fileName} berhasil dimuat.`
    setStatusMessage(message)
    toast.success(message)
  }

  return (
    <Card className="flex flex-col gap-3 rounded-2xl p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-popover p-3.5">
          <span className="text-[13px] font-semibold text-foreground">1. Unduh contoh berkas</span>
          <p className="text-[13px] text-muted-foreground">
            Kolomnya sudah sesuai format (kode, nama, kategori, harga_jual, stok).
          </p>
          <Button
            type="button"
            variant="outline"
            className="mt-auto w-full"
            onClick={downloadImportTemplate}
          >
            <DownloadSimpleIcon data-icon="inline-start" aria-hidden="true" />
            Unduh contoh CSV
          </Button>
        </div>
        <ImportDropzone
          fileInputRef={fileInputRef}
          hasPreview={Boolean(preview)}
          onProcessFile={processFile}
        />
      </div>
      <span role="status" aria-live="polite" className="sr-only">
        {statusMessage}
      </span>
      {error && <FieldError className="ui-reveal-enter">{error}</FieldError>}
      {!preview && uploadedImportId && (
        <Alert variant="success" role="status">
          <CheckCircleIcon aria-hidden="true" />
          <AlertTitle>Berkas sudah tersimpan</AlertTitle>
          <AlertDescription>
            {reuploadFileName
              ? `Berkas ${reuploadFileName} sudah berhasil diunggah dan siap dimasukkan ke katalog.`
              : 'Berkas daftar menu sudah diunggah dan siap dimasukkan ke katalog.'}
          </AlertDescription>
        </Alert>
      )}
      {!preview && !uploadedImportId && needsReupload && (
        <Alert variant="warning" role="status">
          <WarningIcon aria-hidden="true" />
          <AlertTitle>Pilih ulang berkas daftar menu</AlertTitle>
          <AlertDescription>
            {reuploadFileName
              ? `Halaman dimuat ulang sehingga ${reuploadFileName} perlu dipilih lagi sebelum dikirim.`
              : 'Halaman dimuat ulang. Pilih kembali berkas Excel/CSV atau pilih metode lain.'}
          </AlertDescription>
        </Alert>
      )}
      {preview && (
        <ImportPreviewCard
          preview={preview}
          onClear={() => {
            onChange({ importPreview: null, importFile: null })
            setStatusMessage('Berkas dihapus.')
            toast.info('Berkas dihapus.')
          }}
        />
      )}
      {preview && (
        <Alert variant="info" role="status">
          <InfoIcon aria-hidden="true" />
          <AlertTitle>Siap diunggah saat selesai</AlertTitle>
          <AlertDescription>
            Berkas akan divalidasi dan dimasukkan ke katalog otomatis saat kamu menekan Buat toko di
            langkah terakhir.
          </AlertDescription>
        </Alert>
      )}
    </Card>
  )
}
