'use client'

import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { NotificationPanel } from './notification-panel'

export function NotificationSheet({
  workspaceId,
  open,
  onOpenChange,
  pinned,
  onTogglePin
}: {
  workspaceId: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
  pinned?: boolean
  onTogglePin?: () => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" showCloseButton={false} className="gap-0 p-0">
        <SheetTitle className="sr-only">Notifikasi</SheetTitle>
        <NotificationPanel
          workspaceId={workspaceId}
          pinned={pinned}
          onTogglePin={onTogglePin}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  )
}
