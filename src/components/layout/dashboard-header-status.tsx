'use client'

import {
  ArrowClockwiseIcon,
  ChatCircleDotsIcon,
  LightbulbIcon,
  QuestionIcon
} from '@phosphor-icons/react'
import type { PageMeta } from '@/components/layout/dashboard-page-meta'
import { HeaderRevenuePeek, HeaderShiftPeek } from '@/components/layout/header-quick-peeks'
import {
  NavHoverDot,
  NavHoverFrame,
  NavHoverMetricGrid,
  type NavHoverMetric
} from '@/components/layout/nav-hover-shell'
import type { HeaderStatus } from '@/components/layout/use-header-status'
import { Button } from '@/components/ui/button'
import { HoverCard, HoverCardTrigger } from '@/components/ui/hover-card'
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
import { formatNumberId } from '@/shared/format'

export { HeaderQuickTools } from '@/components/layout/dashboard-header-tools'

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

export function HeaderHelpButton({ meta, onOpenHelp }: { meta: PageMeta; onOpenHelp: () => void }) {
  const tips = meta.helpTips.slice(0, 3)
  return (
    <HoverCard>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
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
      </HoverCardTrigger>
      <NavHoverFrame
        title={`Panduan: ${meta.title}`}
        subtitle={meta.subtitle}
        footer="Klik tombol untuk membuka panduan lengkap halaman ini"
      >
        <ul aria-label="Ringkasan tips halaman" className="flex flex-col gap-2">
          {tips.map((tip) => (
            <Item
              key={tip}
              variant="outline"
              render={<li />}
              className="flex-nowrap items-start gap-2.5 rounded-lg px-3 py-2 text-xs leading-relaxed"
            >
              <LightbulbIcon
                weight="duotone"
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0"
              />
              <span className="min-w-0">{tip}</span>
            </Item>
          ))}
        </ul>
      </NavHoverFrame>
    </HoverCard>
  )
}

export function HeaderAssistantButton({
  status,
  chatOpen,
  onToggleChat
}: {
  status?: HeaderStatus
  chatOpen: boolean
  onToggleChat: () => void
}) {
  const hasPending = Boolean(status && status.pendingApprovalsCount > 0)
  const lowStock = status?.lowStockCount ?? 0
  const tone = chatOpen ? 'info' : hasPending || lowStock > 0 ? 'warn' : 'active'
  const metrics: NavHoverMetric[] = [
    {
      label: 'Saran menunggu',
      value: status ? formatNumberId(status.pendingApprovalsCount) : '…',
      detail: hasPending ? 'Perlu keputusan' : 'Aman',
      tone: hasPending ? 'warn' : 'default'
    },
    {
      label: 'Stok menipis',
      value: typeof status?.lowStockCount === 'number' ? formatNumberId(status.lowStockCount) : '…',
      detail: lowStock > 0 ? 'Perlu dicek' : 'Stok aman',
      tone: lowStock > 0 ? 'warn' : 'default'
    },
    {
      label: 'Shift kasir',
      value: status?.canReadShift ? getShiftLabel(status.hasOpenShift) : 'Tidak ada akses',
      detail: 'Status hari ini'
    },
    {
      label: 'Pemeriksaan',
      value: status?.scanPending ? 'Berjalan' : 'Siap',
      detail: 'Asisten toko'
    }
  ]

  return (
    <HoverCard>
      <HoverCardTrigger
        delay={250}
        closeDelay={180}
        render={
          <Button
            type="button"
            size="icon"
            variant={chatOpen ? 'secondary' : 'outline'}
            aria-label={chatOpen ? 'Tutup asisten toko' : 'Buka asisten toko'}
            onClick={onToggleChat}
            className="relative"
          />
        }
      >
        <ChatCircleDotsIcon weight="duotone" aria-hidden="true" />
        <NavHoverDot tone={tone} />
      </HoverCardTrigger>
      <NavHoverFrame
        title="Asisten Toko"
        subtitle="Pintasan Ctrl+J · Tanya stok, omzet, atau minta draf"
        badge={{ tone, label: chatOpen ? 'Terbuka' : hasPending ? 'Ada saran' : 'Siap' }}
        footer="Klik tombol atau tekan Ctrl+J untuk membuka chat"
      >
        <NavHoverMetricGrid metrics={metrics} />
      </NavHoverFrame>
    </HoverCard>
  )
}
