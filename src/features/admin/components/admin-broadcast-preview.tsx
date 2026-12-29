'use client'

import { DataEmptyState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import {
  Panel,
  PanelContent,
  PanelDescription,
  PanelHeader,
  PanelTitle
} from '@/components/ui/panel'
import { formatNumberId } from '@/shared/format'
import type { BroadcastContentInput } from '../types'
import { BROADCAST_KIND_LABELS } from './broadcast-copy'

export function AdminBroadcastPreview({
  values,
  recipientCount
}: {
  values: BroadcastContentInput
  recipientCount: number
}) {
  const heading = values.subject.trim()
  const paragraphs = values.message
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

  if (!heading && paragraphs.length === 0) {
    return (
      <DataEmptyState
        title="Belum ada isi untuk dipratinjau"
        description="Tulis judul dan isi email terlebih dahulu, atau gunakan contoh siap edit."
      />
    )
  }

  return (
    <Panel variant="default" aria-label="Pratinjau isi email">
      <PanelHeader>
        <div className="min-w-0">
          <PanelTitle>{heading || 'Judul email belum diisi'}</PanelTitle>
          <PanelDescription>
            {BROADCAST_KIND_LABELS[values.kind]} · {formatNumberId(recipientCount)} pemilik toko
            terverifikasi
          </PanelDescription>
        </div>
      </PanelHeader>
      <PanelContent className="flex flex-col gap-4 text-sm leading-relaxed text-foreground">
        <p className="font-medium">Halo Pemilik Toko,</p>
        {paragraphs.length > 0 ? (
          paragraphs.map((paragraph, index) => (
            <p key={index} className="whitespace-pre-line text-pretty text-muted-foreground">
              {paragraph}
            </p>
          ))
        ) : (
          <p className="text-muted-foreground">Isi email belum ditulis.</p>
        )}
        <div className="pt-1">
          <Button type="button" variant="outline" disabled>
            Buka Nadi Web
          </Button>
        </div>
        <p className="border-t border-border pt-3 text-xs text-muted-foreground">
          Kamu menerima email ini karena terdaftar sebagai pemilik toko di Nadi Web.
        </p>
      </PanelContent>
    </Panel>
  )
}
