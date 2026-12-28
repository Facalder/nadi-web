import { FileCsvIcon, ImageIcon, XIcon } from '@phosphor-icons/react'
import {
  Attachment,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle
} from '@/components/ui/attachment'
import { Button } from '@/components/ui/button'
import type { ChatAttachmentDraft } from '../types'

export function ChatAttachmentStrip({
  attachments,
  pending,
  onRemove
}: {
  attachments: readonly ChatAttachmentDraft[]
  pending: boolean
  onRemove: (id: string) => void
}) {
  if (attachments.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {attachments.map((att) => (
        <Attachment key={att.id} size="sm" state="done" className="max-w-full">
          <AttachmentMedia variant="icon">
            {att.kind === 'image' ? (
              <ImageIcon weight="duotone" aria-hidden="true" />
            ) : (
              <FileCsvIcon weight="duotone" aria-hidden="true" />
            )}
          </AttachmentMedia>
          <AttachmentContent>
            <AttachmentTitle>{att.name}</AttachmentTitle>
            <AttachmentDescription>{att.summary}</AttachmentDescription>
          </AttachmentContent>
          <AttachmentActions>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending}
              aria-label={`Hapus lampiran ${att.name}`}
              onClick={() => onRemove(att.id)}
            >
              <XIcon aria-hidden="true" />
            </Button>
          </AttachmentActions>
        </Attachment>
      ))}
    </div>
  )
}

export function ImagePrivacyHint({ attachments }: { attachments: readonly ChatAttachmentDraft[] }) {
  if (!attachments.some((att) => att.kind === 'image')) return null
  return (
    <p className="text-xs text-muted-foreground">
      Foto dikirim apa adanya ke asisten tanpa penyamaran otomatis. Hindari menyertakan data pribadi
      sensitif di dalam gambar.
    </p>
  )
}
