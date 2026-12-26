'use client'

import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import type { Permission } from '@/shared/permissions'
import { ChatPanel } from './chat-panel'

export function ChatSheet({
  workspaceId,
  open,
  onOpenChange,
  userName,
  permissions,
  pinned,
  onTogglePin
}: {
  workspaceId?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  userName: string
  permissions: readonly Permission[]
  pinned?: boolean
  onTogglePin?: () => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 bg-background p-0 sm:max-w-md"
      >
        <SheetTitle className="sr-only">Asisten Toko</SheetTitle>
        <ChatPanel
          workspaceId={workspaceId}
          userName={userName}
          permissions={permissions}
          pinned={pinned}
          onTogglePin={onTogglePin}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  )
}
