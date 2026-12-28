'use client'

import { useEffect, useState } from 'react'
import {
  ClockCounterClockwiseIcon,
  ClockIcon,
  PauseCircleIcon,
  ShoppingCartSimpleIcon,
  SignOutIcon,
  WalletIcon
} from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import type { PosMobileTab } from '../hooks/use-pos-overlays'
import type { PosShiftItem } from '../types'

function PosShiftActionButtons(props: {
  canShift: boolean
  canCashflow: boolean
  activeShift: PosShiftItem | null
  heldCount: number
  onOpenShift: () => void
  onCloseShift: () => void
  onOpenHeld: () => void
  onOpenHistory: () => void
  onOpenCashOut: () => void
}) {
  const { canShift, canCashflow, activeShift, heldCount } = props
  return (
    <div className="ml-auto flex shrink-0 items-center gap-1.5">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="outline"
              aria-label={heldCount > 0 ? `Pesanan tertahan (${heldCount})` : 'Pesanan tertahan'}
              onClick={props.onOpenHeld}
              className={heldCount > 0 ? 'gap-1.5 px-2.5' : 'size-9 p-0'}
            />
          }
        >
          <PauseCircleIcon weight="duotone" aria-hidden="true" />
          {heldCount > 0 && (
            <Badge variant="accent" className="type-numeric h-5 min-w-5 px-1.5">
              {heldCount}
            </Badge>
          )}
        </TooltipTrigger>
        <TooltipContent>
          {heldCount > 0 ? `Pesanan tertahan (${heldCount})` : 'Pesanan tertahan'}
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Riwayat transaksi"
              onClick={props.onOpenHistory}
            />
          }
        >
          <ClockCounterClockwiseIcon weight="duotone" aria-hidden="true" />
        </TooltipTrigger>
        <TooltipContent>Riwayat transaksi</TooltipContent>
      </Tooltip>
      {canCashflow && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Catat kas keluar"
                onClick={props.onOpenCashOut}
              />
            }
          >
            <WalletIcon weight="duotone" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Kas keluar</TooltipContent>
        </Tooltip>
      )}
      {canShift && activeShift && (
        <Button type="button" variant="outline" onClick={props.onCloseShift}>
          <SignOutIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>Tutup Shift</span>
        </Button>
      )}
      {canShift && !activeShift && (
        <Button type="button" variant="outline" onClick={props.onOpenShift}>
          <ClockIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>Buka Shift</span>
        </Button>
      )}
    </div>
  )
}

export function PosShiftStatusBar(props: {
  canShift: boolean
  canCashflow: boolean
  activeShift: PosShiftItem | null
  heldCount: number
  onOpenShift: () => void
  onCloseShift: () => void
  onOpenHeld: () => void
  onOpenHistory: () => void
  onOpenCashOut: () => void
}) {
  const { canShift, activeShift } = props
  return (
    <div className="flex flex-nowrap items-center justify-between gap-2 border-b border-border bg-card/40 px-4 py-2">
      <div className="flex min-w-0 items-center gap-2 text-sm">
        {canShift && activeShift ? (
          <>
            <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-foreground">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-success" />
              <span>Shift buka</span>
            </span>
            <span className="hidden truncate text-xs text-muted-foreground md:inline">
              · Sejak {formatDateTimeId(activeShift.openedAt)} · Modal{' '}
              <span className="type-numeric font-medium text-foreground">
                {formatIdr(activeShift.openingCashIdr)}
              </span>
            </span>
          </>
        ) : canShift ? (
          <>
            <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-muted-foreground">
              <span
                aria-hidden="true"
                className="size-2 shrink-0 rounded-full bg-muted-foreground/50"
              />
              <span>Shift tutup</span>
            </span>
            <span className="hidden truncate text-xs text-muted-foreground md:inline">
              · Pembayaran tunai membutuhkan shift terbuka.
            </span>
          </>
        ) : (
          <span className="truncate text-xs text-muted-foreground">Mode kasir aktif</span>
        )}
      </div>
      <PosShiftActionButtons {...props} />
    </div>
  )
}

function useIsLgViewport(): boolean {
  const [isLg, setIsLg] = useState(true)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const sync = () => setIsLg(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return isLg
}

export function PosSplitWorkspace({
  catalogNode,
  cartNode,
  totalItemsCount,
  totalIdr,
  mobileTab,
  onMobileTabChange
}: {
  catalogNode: React.ReactNode
  cartNode: React.ReactNode
  totalItemsCount: number
  totalIdr: number
  mobileTab: PosMobileTab
  onMobileTabChange: (tab: PosMobileTab) => void
}) {
  const isLg = useIsLgViewport()
  if (isLg) {
    return (
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <ResizablePanelGroup orientation="horizontal" className="h-full min-h-0 w-full">
          <ResizablePanel defaultSize={66} minSize={50} className="min-h-0">
            {catalogNode}
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize={34} minSize={28} className="min-h-0">
            {cartNode}
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    )
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <Tabs
        value={mobileTab}
        onValueChange={(next) => onMobileTabChange(next as PosMobileTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="border-b border-border px-4 py-2">
          <TabsList className="w-full">
            <TabsTrigger value="catalog" className="min-h-9 flex-1">
              Katalog Menu
            </TabsTrigger>
            <TabsTrigger value="cart" className="min-h-9 flex-1">
              Keranjang ({totalItemsCount})
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="catalog" className="mt-0 min-h-0 flex-1 overflow-hidden">
          <div className="flex h-full min-h-0 flex-col">
            <div className="min-h-0 flex-1">{catalogNode}</div>
            {totalItemsCount > 0 && (
              <div className="border-t border-border bg-[var(--surface-footer)] px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                <Button
                  type="button"
                  onClick={() => onMobileTabChange('cart')}
                  className="h-11 w-full justify-between gap-2"
                >
                  <span className="flex items-center gap-2">
                    <ShoppingCartSimpleIcon aria-hidden="true" />
                    Lihat Keranjang ({totalItemsCount})
                  </span>
                  <span className="type-numeric">{formatIdr(totalIdr)}</span>
                </Button>
              </div>
            )}
          </div>
        </TabsContent>
        <TabsContent value="cart" className="mt-0 min-h-0 flex-1 overflow-hidden">
          {cartNode}
        </TabsContent>
      </Tabs>
    </div>
  )
}
