'use client'

import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { AdminAlertPanel } from './admin-alert-panel'

export function AdminAlertSheet({
  open,
  onOpenChange,
  pinned,
  onTogglePin
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  pinned?: boolean
  onTogglePin?: () => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" showCloseButton={false} className="gap-0 p-0">
        <SheetTitle className="sr-only">Notifikasi</SheetTitle>
        <AdminAlertPanel
          pinned={pinned}
          onTogglePin={onTogglePin}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  )
}
