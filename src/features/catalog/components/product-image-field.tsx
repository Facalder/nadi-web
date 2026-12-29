'use client'

import { useRef } from 'react'
import { TrashIcon, UploadSimpleIcon } from '@phosphor-icons/react'
import { toast } from '@/lib/toast'
import { ProductImage } from '@/components/layout/product-image'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { getPublicEnv, mbToBytes } from '@/shared/env'
import { useUploadProductImage } from '../hooks/use-catalog'

export function ProductImageField({
  value,
  error,
  onChange
}: {
  value: string
  error?: string
  onChange: (next: string) => void
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const upload = useUploadProductImage()

  const maxImageMb = getPublicEnv().NEXT_PUBLIC_MAX_IMAGE_UPLOAD_MB

  function handleFileSelect(file: File) {
    if (file.size > mbToBytes(maxImageMb)) {
      toast.error(`Ukuran foto maksimal ${maxImageMb} MB.`)
      return
    }
    upload.mutate(file, { onSuccess: (result) => onChange(result.imageUrl) })
  }

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="prod-image-url">Foto menu (opsional)</FieldLabel>
      <div className="flex items-start gap-3">
        <ProductImage
          src={value}
          alt="Pratinjau foto menu"
          sizes="80px"
          className="size-20 shrink-0 rounded-xl border border-border"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              ref={fileInputRef}
              type="file"
              name="productImageFile"
              autoComplete="off"
              placeholder="Pilih foto menu…"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleFileSelect(file)
                if (fileInputRef.current) fileInputRef.current.value = ''
              }}
            />
            <Button
              type="button"
              variant="outline"
              disabled={upload.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadSimpleIcon aria-hidden="true" />
              <span>{upload.isPending ? 'Mengunggah…' : 'Unggah Foto'}</span>
            </Button>
            {value && (
              <Button type="button" variant="ghost" onClick={() => onChange('')}>
                <TrashIcon aria-hidden="true" />
                <span>Hapus</span>
              </Button>
            )}
          </div>
          <Input
            id="prod-image-url"
            name="imageUrl"
            type="url"
            autoComplete="off"
            placeholder="Atau tempel tautan foto https://…"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Format JPG, PNG, atau WebP (maks. {maxImageMb} MB) agar kasir cepat mengenali menu.
          </p>
        </div>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
