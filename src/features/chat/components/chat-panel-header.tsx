'use client'

import {
  ClockCounterClockwiseIcon,
  PlusIcon,
  PushPinIcon,
  PushPinSlashIcon,
  XIcon
} from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { formatDateTimeId } from '@/shared/format'
import type { ChatThread } from '../types'

export function ChatPanelHeader({
  mode = 'chat',
  threads,
  activeThreadId,
  pinned,
  onTogglePin,
  onSelectThread,
  onNewThread,
  onClose
}: {
  mode?: 'chat' | 'workflows'
  threads: readonly ChatThread[]
  activeThreadId: string | null
  pinned?: boolean
  onTogglePin?: () => void
  onSelectThread: (threadId: string) => void
  onNewThread: () => void
  onClose: () => void
}) {
  const isChatMode = mode === 'chat'
  return (
    <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
      <div className="min-w-0">
        <h2 className="truncate font-heading text-sm font-bold text-foreground">Asisten Toko</h2>
      </div>
      <div className="flex items-center gap-1">
        {isChatMode && threads.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Riwayat obrolan"
              render={
                <Button type="button" variant="ghost" size="icon" aria-label="Riwayat obrolan" />
              }
            >
              <ClockCounterClockwiseIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Obrolan Sebelumnya</DropdownMenuLabel>
                {threads.map((thread) => (
                  <DropdownMenuItem
                    key={thread.id}
                    onClick={() => onSelectThread(thread.id)}
                    className="flex flex-col items-start gap-0.5 py-2"
                  >
                    <span className="w-full truncate text-sm font-medium text-foreground">
                      {thread.id === activeThreadId ? `${thread.title} (Aktif)` : thread.title}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTimeId(thread.updatedAt)}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {isChatMode && (
          <Button type="button" variant="ghost" onClick={onNewThread} className="gap-1.5 px-2.5">
            <PlusIcon weight="duotone" aria-hidden="true" />
            <span className="text-xs">Baru</span>
          </Button>
        )}
        {onTogglePin && (
          <Button
            type="button"
            variant={pinned ? 'secondary' : 'ghost'}
            size="icon"
            aria-label={pinned ? 'Lepas sematan panel asisten' : 'Sematkan panel asisten'}
            aria-pressed={Boolean(pinned)}
            onClick={onTogglePin}
          >
            {pinned ? (
              <PushPinSlashIcon weight="duotone" aria-hidden="true" />
            ) : (
              <PushPinIcon weight="duotone" aria-hidden="true" />
            )}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Tutup panel asisten"
          onClick={onClose}
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
