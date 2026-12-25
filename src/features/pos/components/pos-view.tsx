'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { CookingPotIcon, ReceiptIcon } from '@phosphor-icons/react'
import { CloseShiftDialog, OpenShiftDialog } from '@/components/layout/shift-dialogs'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuthMeQuery } from '@/features/auth'
import { showApiErrorToast } from '@/lib/api-feedback'
import { formatDateTimeId, formatIdr } from '@/shared/format'
import { hasPermission } from '@/shared/permissions'
import { ROUTES } from '@/shared/routes'
import { cn } from 'cn'
import {
  useOpenPosShiftQuery,
  usePosCustomersQuery,
  usePosMutations,
  usePosProductsQuery,
  usePosPromosQuery
} from '../hooks/use-pos'
import { usePosCartState } from '../hooks/use-pos-cart'
import type { PosShiftItem, PosTransactionResult } from '../types'
import { PosCartPane } from './pos-cart-pane'
import { PosCatalogPane } from './pos-catalog-pane'
import { PosReceiptDialog } from './pos-receipt-dialog'

function PosShiftStatusBar({
  canShift,
  canKitchen,
  activeShift,
  onOpenShift,
  onCloseShift
}: {
  canShift: boolean
  canKitchen: boolean
  activeShift: PosShiftItem | null
  onOpenShift: () => void
  onCloseShift: () => void
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/40 px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {canShift && activeShift ? (
          <>
            <Badge variant="default">Shift Buka</Badge>
            <span className="text-xs text-muted-foreground">
              Sejak {formatDateTimeId(activeShift.openedAt)} · Modal{' '}
              <span className="type-numeric font-medium text-foreground">
                {formatIdr(activeShift.openingCashIdr)}
              </span>
            </span>
          </>
        ) : canShift ? (
          <>
            <Badge variant="secondary">Shift Belum Dibuka</Badge>
            <span className="text-xs text-muted-foreground">
              Buka shift terlebih dahulu agar pencatatan kas laci tetap akurat.
            </span>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">Mode transaksi kasir aktif</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {canShift && activeShift && (
          <Button type="button" variant="outline" size="sm" onClick={onCloseShift}>
            Tutup Shift
          </Button>
        )}
        {canShift && !activeShift && (
          <Button type="button" size="sm" onClick={onOpenShift}>
            Buka Shift
          </Button>
        )}
        {canKitchen && (
          <Link
            href={ROUTES.KITCHEN}
            className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1.5')}
          >
            <CookingPotIcon aria-hidden="true" />
            <span className="hidden sm:inline">Dapur</span>
          </Link>
        )}
        <Link
          href={ROUTES.TRANSACTIONS}
          className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1.5')}
        >
          <ReceiptIcon aria-hidden="true" />
          <span className="hidden sm:inline">Riwayat</span>
        </Link>
      </div>
    </div>
  )
}

function PosSplitWorkspace({
  catalogNode,
  cartNode,
  totalItemsCount
}: {
  catalogNode: React.ReactNode
  cartNode: React.ReactNode
  totalItemsCount: number
}) {
  return (
    <>
      <div className="hidden min-h-0 flex-1 lg:block">
        <ResizablePanelGroup orientation="horizontal" className="h-full w-full">
          <ResizablePanel defaultSize="62%" minSize="380px">
            {catalogNode}
          </ResizablePanel>
          <ResizableHandle withHandle aria-label="Ubah lebar panel katalog dan keranjang" />
          <ResizablePanel defaultSize="38%" minSize="320px">
            {cartNode}
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      <Tabs defaultValue="katalog" className="flex min-h-0 flex-1 flex-col lg:hidden">
        <div className="border-b border-border px-4 py-2">
          <TabsList aria-label="Panel kasir" className="w-full">
            <TabsTrigger value="katalog">Katalog</TabsTrigger>
            <TabsTrigger value="keranjang">
              Keranjang{totalItemsCount > 0 ? ` (${totalItemsCount})` : ''}
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="katalog" className="min-h-0 flex-1 overflow-hidden">
          {catalogNode}
        </TabsContent>
        <TabsContent value="keranjang" className="min-h-0 flex-1 overflow-hidden">
          {cartNode}
        </TabsContent>
      </Tabs>
    </>
  )
}

export function PosView() {
  const meQuery = useAuthMeQuery(true)
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const canTransact = hasPermission(permissions, 'pos:transact')
  const canShift = hasPermission(permissions, 'pos:shift')
  const canKitchen = hasPermission(permissions, 'pos:kitchen')
  const productsQuery = usePosProductsQuery(hasPermission(permissions, 'products:read'))
  const promosQuery = usePosPromosQuery(hasPermission(permissions, 'promos:read'))
  const customersQuery = usePosCustomersQuery(hasPermission(permissions, 'customers:read'))
  const shiftQuery = useOpenPosShiftQuery(canShift)
  const mutations = usePosMutations()

  const activeShift = shiftQuery.data?.items[0] ?? null
  const [openShiftModal, setOpenShiftModal] = useState(false)
  const [closeShiftModal, setCloseShiftModal] = useState(false)
  const [receipt, setReceipt] = useState<PosTransactionResult | null>(null)
  const [mountedAt] = useState(() => Date.now())

  const eligiblePromos = useMemo(() => {
    return (promosQuery.data?.items ?? []).filter((promo) => {
      if (!promo.isActive) return false
      const start = Date.parse(promo.startsAt)
      const end = Date.parse(promo.endsAt)
      return !Number.isNaN(start) && !Number.isNaN(end) && mountedAt >= start && mountedAt <= end
    })
  }, [promosQuery.data?.items, mountedAt])

  const cart = usePosCartState(eligiblePromos)

  async function handleCheckout() {
    if (cart.lines.length === 0 || mutations.checkout.isPending) return
    try {
      const result = await mutations.checkout.mutateAsync({
        shiftId: activeShift?.id ?? null,
        customerId: cart.customerId,
        promoId: cart.selectedPromo?.id ?? null,
        orderType: cart.orderType,
        paymentMethod: cart.paymentMethod,
        amountPaidIdr: cart.paymentMethod === 'cash' ? cart.amountPaidIdr : cart.totalIdr,
        idempotencyKey: cart.draftKey,
        notes: cart.notes.trim() || null,
        items: cart.lines.map((line) => ({ productId: line.product.id, qty: line.qty }))
      })
      setReceipt(result)
      cart.clearCart()
    } catch (error) {
      showApiErrorToast(error)
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PosShiftStatusBar
        canShift={canShift}
        canKitchen={canKitchen}
        activeShift={activeShift}
        onOpenShift={() => setOpenShiftModal(true)}
        onCloseShift={() => setCloseShiftModal(true)}
      />
      <PosSplitWorkspace
        totalItemsCount={cart.totalItemsCount}
        catalogNode={
          <PosCatalogPane
            products={productsQuery.data?.items ?? []}
            isLoading={productsQuery.isPending}
            isError={productsQuery.isError}
            onRetry={() => void productsQuery.refetch()}
            cartQtyByProductId={cart.cartQtyMap}
            onAddProduct={cart.addProduct}
          />
        }
        cartNode={
          <PosCartPane
            lines={cart.lines}
            customers={customersQuery.data?.items ?? []}
            promos={eligiblePromos}
            orderType={cart.orderType}
            customerId={cart.customerId}
            promoId={cart.selectedPromo?.id ?? null}
            paymentMethod={cart.paymentMethod}
            amountPaidIdr={cart.amountPaidIdr}
            notes={cart.notes}
            subtotalIdr={cart.subtotalIdr}
            discountIdr={cart.discountIdr}
            totalIdr={cart.totalIdr}
            canTransact={canTransact}
            pending={mutations.checkout.isPending}
            onChangeQty={cart.changeQty}
            onRemoveLine={cart.removeLine}
            onClearCart={cart.clearCart}
            onOrderTypeChange={cart.setOrderType}
            onCustomerChange={cart.setCustomerId}
            onPromoChange={cart.setPromoId}
            onPaymentMethodChange={cart.changePaymentMethod}
            onAmountPaidChange={cart.setAmountPaidIdr}
            onNotesChange={cart.setNotes}
            onCheckout={() => void handleCheckout()}
          />
        }
      />
      <OpenShiftDialog
        open={openShiftModal}
        pending={mutations.openShift.isPending}
        onOpenChange={setOpenShiftModal}
        onSubmit={async (values) => {
          await mutations.openShift.mutateAsync(values)
        }}
      />
      <CloseShiftDialog
        shift={closeShiftModal ? activeShift : null}
        pending={mutations.closeShift.isPending}
        onOpenChange={setCloseShiftModal}
        onSubmit={async (values) => {
          await mutations.closeShift.mutateAsync(values)
        }}
      />
      <PosReceiptDialog transaction={receipt} onClose={() => setReceipt(null)} />
    </div>
  )
}
