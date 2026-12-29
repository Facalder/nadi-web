'use client'

import { Input } from '@/components/ui/input'
import { useRef, useState, type DragEvent } from 'react'
import { UploadSimpleIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getPublicEnv } from '@/shared/env'
import { MEDIA_ASSET_CATEGORIES, type MediaAssetCategory } from '@/shared/enums'
import { MEDIA_CATEGORY_LABELS } from './media-asset-card'

const ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf'

export function MediaUploadZone({
  pending,
  onUpload
}: {
  pending: boolean
  onUpload: (file: File, category: MediaAssetCategory) => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [category, setCategory] = useState<MediaAssetCategory>('product')
  const [dragging, setDragging] = useState(false)

  function handleFiles(files: FileList | null) {
    const file = files?.[0]
    if (file) onUpload(file, category)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragging(false)
    if (!pending) handleFiles(event.dataTransfer.files)
  }

  return (
    <Card
      onDragOver={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      data-dragging={dragging ? 'true' : undefined}
      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="text-sm font-medium text-foreground">Unggah berkas baru</p>
        <p className="text-xs text-muted-foreground">
          Tarik berkas ke sini atau pilih manual. Gambar JPG, PNG, WebP maks{' '}
          {getPublicEnv().NEXT_PUBLIC_MAX_IMAGE_UPLOAD_MB} MB; PDF maks{' '}
          {getPublicEnv().NEXT_PUBLIC_MAX_DOCUMENT_UPLOAD_MB} MB untuk bukti kas dan dokumen.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={category}
          onValueChange={(next) => {
            if (next && MEDIA_ASSET_CATEGORIES.includes(next as MediaAssetCategory)) {
              setCategory(next as MediaAssetCategory)
            }
          }}
        >
          <SelectTrigger className="w-40" aria-label="Kategori berkas unggahan">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {MEDIA_ASSET_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {MEDIA_CATEGORY_LABELS[cat]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Input
          ref={inputRef}
          type="file"
          name="media-file"
          autoComplete="off"
          placeholder="Pilih berkas…"
          accept={ACCEPT}
          className="hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(event) => {
            handleFiles(event.target.files)
            event.target.value = ''
          }}
        />
        <Button type="button" disabled={pending} onClick={() => inputRef.current?.click()}>
          <UploadSimpleIcon aria-hidden="true" />
          <span>{pending ? 'Mengunggah…' : 'Pilih Berkas'}</span>
        </Button>
      </div>
    </Card>
  )
}
