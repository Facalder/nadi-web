'use client'

import { Input } from '@/components/ui/input'
import { useRef } from 'react'
import { DownloadSimpleIcon, UploadSimpleIcon } from '@phosphor-icons/react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { IMPORT_TYPES, type ImportType } from '@/shared/enums'
import { IMPORT_TYPE_LABELS } from '@/shared/format'
import { API_ROUTES } from '@/shared/routes'
import { cn } from 'cn'

export function ImportUploadCard({
  apiBase,
  importType,
  onTypeChange,
  uploading,
  onUpload
}: {
  apiBase: string
  importType: ImportType
  onTypeChange: (next: ImportType) => void
  uploading: boolean
  onUpload: (file: File) => void
}) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Unggah berkas CSV atau Excel</CardTitle>
        <CardDescription className="text-sm">
          Pilih jenis data, unduh contoh berkas, lalu unggah berkasmu untuk diperiksa sebelum
          disimpan.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        <Select value={importType} onValueChange={(v) => v && onTypeChange(v as ImportType)}>
          <SelectTrigger aria-label="Jenis data impor" className="min-w-52 rounded-lg">
            <SelectValue>{IMPORT_TYPE_LABELS[importType]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {IMPORT_TYPES.map((t) => (
                <SelectItem key={t} value={t}>
                  {IMPORT_TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <a
          href={`${apiBase}${API_ROUTES.IMPORTS}/template?importType=${importType}`}
          className={cn(buttonVariants({ variant: 'outline' }), 'gap-2')}
        >
          <DownloadSimpleIcon aria-hidden="true" />
          <span>Unduh Contoh CSV</span>
        </a>
        <Input
          ref={fileRef}
          type="file"
          name="importFile"
          autoComplete="off"
          placeholder="Pilih berkas…"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (!f) return
            onUpload(f)
            if (fileRef.current) fileRef.current.value = ''
          }}
        />
        <Button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="gap-2"
        >
          <UploadSimpleIcon aria-hidden="true" />
          <span>{uploading ? 'Mengunggah…' : 'Pilih & Unggah Berkas'}</span>
        </Button>
      </CardContent>
    </Card>
  )
}
