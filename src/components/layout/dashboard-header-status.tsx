'use client'

import { ArrowClockwiseIcon, ChatCircleDotsIcon } from '@phosphor-icons/react'
import type { PageMeta } from '@/components/layout/dashboard-page-meta'
import { HeaderRevenuePeek, HeaderShiftPeek } from '@/components/layout/header-quick-peeks'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Button } from '@/components/ui/button'
import { Item } from '@/components/ui/item'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Spinner } from '@/components/ui/spinner'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export function HeaderHelpSheet({
  open,
  onOpenChange,
  meta
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  meta: PageMeta
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>Panduan: {meta.title}</SheetTitle>
          <SheetDescription>{meta.subtitle}</SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
          <ul className="flex flex-col gap-3">
            {meta.helpTips.map((tip) => (
              <Item
                variant="outline"
                render={<li />}
                key={tip}
                className="block gap-0 px-4 py-3 text-[15px] leading-relaxed"
              >
                {tip}
              </Item>
            ))}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function getShiftLabel(hasOpenShift: boolean | null): string {
  if (hasOpenShift === null) return 'Shift …'
  return hasOpenShift ? 'Shift buka' : 'Shift tutup'
}

export function HeaderTodayStatus({ status }: { status: HeaderStatus }) {
  if (!status.canReadRevenue && !status.canReadShift) return null
  if (status.todayFailed) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="outline"
              disabled={status.todayRetrying}
              onClick={status.retryToday}
              aria-label="Data hari ini belum termuat. Muat ulang"
              className="size-9 p-0 @xl/header:w-auto @xl/header:px-3"
            />
          }
        >
          {status.todayRetrying ? (
            <Spinner aria-hidden="true" />
          ) : (
            <ArrowClockwiseIcon weight="duotone" aria-hidden="true" />
          )}
          <span className="hidden @xl/header:inline">Belum termuat</span>
        </TooltipTrigger>
        <TooltipContent>Data hari ini belum termuat. Klik untuk memuat ulang.</TooltipContent>
      </Tooltip>
    )
  }
  return (
    <>
      {status.canReadShift && (
        <HeaderShiftPeek
          hasOpenShift={status.hasOpenShift}
          label={getShiftLabel(status.hasOpenShift)}
          hideOnSmall={status.canReadRevenue}
        />
      )}
      {status.canReadRevenue && <HeaderRevenuePeek status={status} />}
    </>
  )
}

export function HeaderAssistantButton({
  chatOpen,
  onToggleChat
}: {
  chatOpen: boolean
  onToggleChat: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant={chatOpen ? 'secondary' : 'outline'}
            aria-label={chatOpen ? 'Tutup asisten toko' : 'Buka asisten toko'}
            onClick={onToggleChat}
            className="size-9 gap-1.5 p-0 @xl/header:w-auto @xl/header:px-3"
          />
        }
      >
        <ChatCircleDotsIcon weight="duotone" aria-hidden="true" />
        <span className="hidden @xl/header:inline">Asisten</span>
      </TooltipTrigger>
      <TooltipContent>Asisten Toko (Ctrl+J)</TooltipContent>
    </Tooltip>
  )
}
