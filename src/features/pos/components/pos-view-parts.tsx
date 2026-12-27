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
import { formatDateTimeId, formatIdr } from '@/shared/format'
import type { PosMobileTab } from '../hooks/use-pos-overlays'
import type { PosShiftItem } from '../types'

export function PosShiftStatusBar({
  canShift,
  canCashflow,
  activeShift,
  heldCount,
  onOpenShift,
  onCloseShift,
  onOpenHeld,
  onOpenHistory,
  onOpenCashOut
}: {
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
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/40 px-4 py-2 inset-shadow-ui-surface">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {canShift && activeShift ? (
          <>
            <Badge variant="default">Shift Buka</Badge>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Sejak {formatDateTimeId(activeShift.openedAt)} · Modal{' '}
              <span className="type-numeric font-medium text-foreground">
                {formatIdr(activeShift.openingCashIdr)}
              </span>
            </span>
          </>
        ) : canShift ? (
          <>
            <Badge variant="secondary">Shift Belum Dibuka</Badge>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Pembayaran tunai membutuhkan shift terbuka. Non-tunai tetap bisa diproses.
            </span>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">Mode kasir aktif</span>
        )}
      </div>
      <div className="ml-auto flex flex-wrap items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          onClick={onOpenHeld}
          className={
            heldCount > 0 ? 'gap-1.5 px-2.5 sm:px-3' : 'size-9 gap-1.5 p-0 sm:w-auto sm:px-3'
          }
        >
          <PauseCircleIcon weight="duotone" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Tertahan</span>
          {heldCount > 0 && (
            <Badge variant="default" className="type-numeric h-5 min-w-5 px-1.5">
              {heldCount}
            </Badge>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onOpenHistory}
          className="size-9 gap-1.5 p-0 sm:w-auto sm:px-3"
        >
          <ClockCounterClockwiseIcon weight="duotone" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Riwayat</span>
        </Button>
        {canCashflow && (
          <Button
            type="button"
            variant="outline"
            onClick={onOpenCashOut}
            className="size-9 gap-1.5 p-0 sm:w-auto sm:px-3"
          >
            <WalletIcon weight="duotone" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Kas Keluar</span>
          </Button>
        )}
        {canShift && activeShift && (
          <Button type="button" variant="outline" onClick={onCloseShift}>
            <SignOutIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>Tutup Shift</span>
          </Button>
        )}
        {canShift && !activeShift && (
          <Button type="button" variant="outline" onClick={onOpenShift}>
            <ClockIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
            <span>Buka Shift</span>
          </Button>
        )}
      </div>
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
          <ResizablePanel defaultSize={63} minSize={48} className="min-h-0">
            {catalogNode}
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel defaultSize={37} minSize={30} className="min-h-0">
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
              <div className="border-t border-border bg-popover px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] inset-shadow-ui-surface">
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
