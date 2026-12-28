'use client'

import { useRef, type RefObject } from 'react'
import { PaperclipIcon, PaperPlaneTiltIcon, WarningCircleIcon } from '@phosphor-icons/react'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InputGroup, InputGroupAddon, InputGroupTextarea } from '@/components/ui/input-group'
import type { Permission } from '@/shared/permissions'
import { matchChatCommands, type ChatCommand } from '../lib/chat-commands'
import type { ChatAttachmentDraft } from '../types'
import { readChatAttachmentFile } from './chat-attachment-helpers'
import { ChatCommandMenu } from './chat-command-menu'
import { ChatAttachmentStrip, ImagePrivacyHint } from './chat-composer-attachments'

const MAX_ATTACHMENTS = 3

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
  permissions: readonly Permission[]
  onChange: (value: string) => void
  onAddAttachments: (items: ChatAttachmentDraft[]) => void
  onRemoveAttachment: (id: string) => void
  onAttachmentError: (message: string) => void
  onSubmit: () => void
  onDismissError: () => void
}

function ComposerCounter({ length }: { length: number }) {
  if (length > 1200) {
    return (
      <span className="type-numeric truncate text-xs text-muted-foreground">{length}/1500</span>
    )
  }
  return (
    <span className="hidden truncate text-xs text-muted-foreground @[23rem]/composer:inline">
      Enter kirim, / untuk perintah cepat
    </span>
  )
}

function ComposerError({
  message,
  pending,
  onRetry,
  onDismiss
}: {
  message: string
  pending: boolean
  onRetry: () => void
  onDismiss: () => void
}) {
  return (
    <Alert variant="destructive" role="alert">
      <WarningCircleIcon weight="duotone" aria-hidden="true" />
      <AlertTitle>Pesan belum terkirim</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      <AlertAction>
        <Button type="button" variant="ghost" onClick={onDismiss}>
          Tutup
        </Button>
        <Button type="button" variant="secondary" disabled={pending} onClick={onRetry}>
          Coba Lagi
        </Button>
      </AlertAction>
    </Alert>
  )
}

function ComposerToolbar({
  length,
  pending,
  canSend,
  attachDisabled,
  onAttach
}: {
  length: number
  pending: boolean
  canSend: boolean
  attachDisabled: boolean
  onAttach: () => void
}) {
  return (
    <InputGroupAddon align="block-end" className="justify-between gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={attachDisabled}
          aria-label="Lampirkan gambar atau berkas CSV"
          onClick={onAttach}
          className="shrink-0"
        >
          <PaperclipIcon weight="duotone" aria-hidden="true" />
        </Button>
        <ComposerCounter length={length} />
      </div>
      <Button
        type="submit"
        variant="default"
        size="default"
        disabled={!canSend}
        className="shrink-0"
      >
        <PaperPlaneTiltIcon aria-hidden="true" />
        <span>{pending ? 'Mengirim…' : 'Kirim'}</span>
      </Button>
    </InputGroupAddon>
  )
}

export function ChatComposer({
  inputRef,
  draft,
  attachments,
  pending,
  errorMessage,
  permissions,
  onChange,
  onAddAttachments,
  onRemoveAttachment,
  onAttachmentError,
  onSubmit,
  onDismissError
}: ChatComposerProps) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const canSend = !pending && (draft.trim().length > 0 || attachments.length > 0)
  const commands = matchChatCommands(draft, permissions)

  function pickCommand(command: ChatCommand) {
    onChange(command.prompt)
    inputRef.current?.focus()
  }

  function submit() {
    if (commands[0]) pickCommand(commands[0])
    else onSubmit()
  }

  async function handleFilesSelected(files: FileList | null) {
    const added = await collectChatAttachments(files, attachments.length, onAttachmentError)
    if (added.length > 0) onAddAttachments(added)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <form
      method="POST"
      noValidate
      className="@container/composer shrink-0 space-y-2 border-t border-border bg-background/80 p-3"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      {errorMessage && (
        <ComposerError
          message={errorMessage}
          pending={pending}
          onRetry={onSubmit}
          onDismiss={onDismissError}
        />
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
      <ChatCommandMenu commands={commands} onPick={pickCommand} />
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
            if (event.key === 'Escape' && commands.length > 0) {
              event.preventDefault()
              event.stopPropagation()
              onChange('')
              return
            }
            if (event.key !== 'Enter' || event.shiftKey) return
            const isFinePointer = window.matchMedia('(pointer: fine)').matches
            if (!isFinePointer) return
            event.preventDefault()
            if (event.nativeEvent.isComposing || event.keyCode === 229) return
            submit()
          }}
        />
        <ComposerToolbar
          length={draft.length}
          pending={pending}
          canSend={canSend}
          attachDisabled={pending || attachments.length >= MAX_ATTACHMENTS}
          onAttach={() => fileRef.current?.click()}
        />
      </InputGroup>
    </form>
  )
}
