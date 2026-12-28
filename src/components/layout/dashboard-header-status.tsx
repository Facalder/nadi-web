'use client'

import {
  ArrowClockwiseIcon,
  ArrowsClockwiseIcon,
  ChatCircleDotsIcon,
  LightbulbIcon,
  MagnifyingGlassIcon,
  QuestionIcon
} from '@phosphor-icons/react'
import type { PageMeta } from '@/components/layout/dashboard-page-meta'
import { HeaderRevenuePeek, HeaderShiftPeek } from '@/components/layout/header-quick-peeks'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Button } from '@/components/ui/button'
import { Item } from '@/components/ui/item'
import { Kbd } from '@/components/ui/kbd'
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
                className="flex items-start gap-3 px-4 py-3 text-sm leading-relaxed"
              >
                <LightbulbIcon
                  weight="duotone"
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-primary"
                />
                <span>{tip}</span>
              </Item>
            ))}
          </ul>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function getShiftLabel(hasOpenShift: boolean | null): string {
  if (hasOpenShift === null) return '…'
  return hasOpenShift ? 'Buka' : 'Tutup'
}

export function HeaderTodayStatus({
  status,
  revenueOpen = false,
  onToggleRevenue
}: {
  status: HeaderStatus
  revenueOpen?: boolean
  onToggleRevenue?: () => void
}) {
  if (!status.canReadRevenue && !status.canReadShift) return null
  if (status.todayFailed) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={status.todayRetrying}
              onClick={status.retryToday}
              aria-label="Data hari ini belum termuat. Muat ulang"
            />
          }
        >
          {status.todayRetrying ? (
            <Spinner aria-hidden="true" />
          ) : (
            <ArrowClockwiseIcon weight="duotone" aria-hidden="true" />
          )}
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
      {status.canReadRevenue && (
        <HeaderRevenuePeek status={status} open={revenueOpen} onToggle={onToggleRevenue} />
      )}
    </>
  )
}

export function HeaderQuickTools({
  status,
  onOpenCommand
}: {
  status: HeaderStatus
  onOpenCommand: () => void
}) {
  return (
    <>
      {status.hasWorkspace && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                aria-label="Cari dan aksi cepat (Ctrl+K)"
                onClick={onOpenCommand}
                className="size-9 gap-2 p-0 @5xl/header:w-auto @5xl/header:px-2.5"
              />
            }
          >
            <MagnifyingGlassIcon weight="duotone" aria-hidden="true" />
            <Kbd className="hidden @5xl/header:inline-flex">Ctrl+K</Kbd>
          </TooltipTrigger>
          <TooltipContent>Cari &amp; Aksi Cepat (Ctrl+K)</TooltipContent>
        </Tooltip>
      )}
      {status.canScanAi && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={status.scanPending ? 'Memeriksa kondisi toko' : 'Cek Kondisi Toko'}
                disabled={status.scanPending}
                onClick={status.triggerScan}
                className="hidden @4xl/header:inline-flex"
              />
            }
          >
            {status.scanPending ? (
              <Spinner aria-hidden="true" />
            ) : (
              <ArrowsClockwiseIcon weight="duotone" aria-hidden="true" />
            )}
          </TooltipTrigger>
          <TooltipContent>
            {status.scanPending ? 'Memeriksa kondisi toko…' : 'Cek Kondisi Toko'}
          </TooltipContent>
        </Tooltip>
      )}
    </>
  )
}

export function HeaderHelpButton({ onOpenHelp }: { onOpenHelp: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Bantuan halaman ini"
            onClick={onOpenHelp}
            className="hidden @4xl/header:inline-flex"
          />
        }
      >
        <QuestionIcon weight="duotone" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent>Bantuan halaman ini</TooltipContent>
    </Tooltip>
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
            size="icon"
            variant={chatOpen ? 'secondary' : 'outline'}
            aria-label={chatOpen ? 'Tutup asisten toko' : 'Buka asisten toko'}
            onClick={onToggleChat}
          />
        }
      >
        <ChatCircleDotsIcon weight="duotone" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent>Asisten Toko (Ctrl+J)</TooltipContent>
    </Tooltip>
  )
}
