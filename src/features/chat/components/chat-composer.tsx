'use client'

import { useRef, type RefObject } from 'react'
import {
  FileCsvIcon,
  ImageIcon,
  PaperclipIcon,
  PaperPlaneTiltIcon,
  WarningCircleIcon,
  XIcon
} from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Attachment,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle
} from '@/components/ui/attachment'
import { Button } from '@/components/ui/button'
import { FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupTextarea } from '@/components/ui/input-group'
import type { ChatAttachmentDraft } from '../types'
import { readChatAttachmentFile } from './chat-attachment-helpers'

const MAX_ATTACHMENTS = 3

function ChatAttachmentStrip({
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

async function collectChatAttachments(
  files: FileList | null,
  currentCount: number,
  onError: (message: string) => void
): Promise<ChatAttachmentDraft[]> {
  if (!files || files.length === 0) return []
  const slots = Math.max(0, MAX_ATTACHMENTS - currentCount)
  if (slots === 0) {
    onError(`Maksimal ${MAX_ATTACHMENTS} lampiran per pesan.`)
    return []
  }
  const added: ChatAttachmentDraft[] = []
  for (const file of Array.from(files).slice(0, slots)) {
    try {
      added.push(await readChatAttachmentFile(file))
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal membaca berkas lampiran.')
    }
  }
  return added
}

type ChatComposerProps = {
  inputRef: RefObject<HTMLTextAreaElement | null>
  draft: string
  attachments: readonly ChatAttachmentDraft[]
  pending: boolean
  errorMessage: string | null
  onChange: (value: string) => void
  onAddAttachments: (items: ChatAttachmentDraft[]) => void
  onRemoveAttachment: (id: string) => void
  onAttachmentError: (message: string) => void
  onSubmit: () => void
  onDismissError: () => void
}

function ImagePrivacyHint({ attachments }: { attachments: readonly ChatAttachmentDraft[] }) {
  if (!attachments.some((att) => att.kind === 'image')) return null
  return (
    <p className="text-xs text-muted-foreground">
      Foto dikirim apa adanya ke asisten tanpa penyamaran otomatis. Hindari menyertakan data pribadi
      sensitif di dalam gambar.
    </p>
  )
}

export function ChatComposer({
  inputRef,
  draft,
  attachments,
  pending,
  errorMessage,
  onChange,
  onAddAttachments,
  onRemoveAttachment,
  onAttachmentError,
  onSubmit,
  onDismissError
}: ChatComposerProps) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const remainingWarn = draft.length > 1200
  const canSend = !pending && (draft.trim().length > 0 || attachments.length > 0)

  async function handleFilesSelected(files: FileList | null) {
    const added = await collectChatAttachments(files, attachments.length, onAttachmentError)
    if (added.length > 0) onAddAttachments(added)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <form
      method="POST"
      noValidate
      className="shrink-0 space-y-2 border-t border-border bg-background/80 p-3 inset-shadow-ui-surface"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      {errorMessage && (
        <Alert variant="destructive" role="alert">
          <WarningCircleIcon weight="duotone" aria-hidden="true" />
          <AlertTitle>Pesan belum terkirim</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
          <AlertAction>
            <Button type="button" variant="ghost" onClick={onDismissError}>
              Tutup
            </Button>
            <Button type="button" variant="secondary" disabled={pending} onClick={onSubmit}>
              Coba Lagi
            </Button>
          </AlertAction>
        </Alert>
      )}
      <ChatAttachmentStrip
        attachments={attachments}
        pending={pending}
        onRemove={onRemoveAttachment}
      />
      <ImagePrivacyHint attachments={attachments} />
      <Input
        ref={fileRef}
        type="file"
        name="chatAttachment"
        autoComplete="off"
        placeholder="Pilih gambar atau CSV…"
        accept="image/jpeg,image/png,image/webp,.csv,text/csv"
        multiple
        className="hidden"
        onChange={(event) => void handleFilesSelected(event.target.files)}
      />
      <FieldLabel htmlFor="chat-composer-input" className="sr-only">
        Tulis pesan untuk asisten toko
      </FieldLabel>
      <InputGroup>
        <InputGroupTextarea
          ref={inputRef}
          id="chat-composer-input"
          name="chatMessage"
          autoComplete="off"
          rows={2}
          maxLength={1500}
          placeholder="Tanya stok, buat jabatan/produk/pelanggan, atau lampirkan gambar/CSV…"
          value={draft}
          disabled={pending}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey) return
            const isFinePointer = window.matchMedia('(pointer: fine)').matches
            if (!isFinePointer) return
            event.preventDefault()
            if (event.nativeEvent.isComposing || event.keyCode === 229) return
            onSubmit()
          }}
        />
        <InputGroupAddon align="block-end" className="justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={pending || attachments.length >= MAX_ATTACHMENTS}
              aria-label="Lampirkan gambar atau berkas CSV"
              onClick={() => fileRef.current?.click()}
            >
              <PaperclipIcon weight="duotone" aria-hidden="true" />
            </Button>
            <span className="text-xs text-muted-foreground">
              {remainingWarn
                ? `${draft.length}/1500 karakter`
                : 'Enter kirim, Shift+Enter baris baru'}
            </span>
          </div>
          <Button type="submit" variant="default" size="default" disabled={!canSend}>
            <PaperPlaneTiltIcon aria-hidden="true" />
            <span>{pending ? 'Mengirim…' : 'Kirim'}</span>
          </Button>
        </InputGroupAddon>
      </InputGroup>
    </form>
  )
}
