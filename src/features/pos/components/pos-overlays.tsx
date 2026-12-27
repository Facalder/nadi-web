'use client'

import { toast } from '@/lib/toast'
import { CloseShiftDialog, OpenShiftDialog } from '@/components/layout/shift-dialogs'
import type { usePosMutations } from '../hooks/use-pos'
import type { PosCart } from '../hooks/use-pos-cart'
import type { PosOverlayState } from '../hooks/use-pos-overlays'
import type { PosOptionGroup, PosShiftItem } from '../types'
import { PosHeldOrdersSheet } from './pos-held-orders-sheet'
import { PosHistorySheet } from './pos-history-sheet'
import { PosLineDialog, type PosLineTarget } from './pos-line-dialog'
import { PosPaymentDialog } from './pos-payment-dialog'
import { PosReceiptDialog } from './pos-receipt-dialog'

export function PosOverlays(props: {
  ui: PosOverlayState
  cart: PosCart
  activeShift: PosShiftItem | null
  optionGroups: readonly PosOptionGroup[]
  canShift: boolean
  canTransact: boolean
  canVoid: boolean
  mutations: ReturnType<typeof usePosMutations>
  lineTarget: PosLineTarget | null
  setLineTarget: (target: PosLineTarget | null) => void
  onCheckout: () => void
}) {
  const { ui, cart, mutations } = props

  return (
    <>
      <PosPaymentDialog
        open={ui.paymentModalOpen}
        onOpenChange={ui.setPaymentModalOpen}
        cart={cart}
        hasOpenShift={Boolean(props.activeShift)}
        canShift={props.canShift}
        canTransact={props.canTransact}
        pending={mutations.checkout.isPending}
        onOpenShift={() => ui.setOpenShiftModal(true)}
        onConfirm={props.onCheckout}
      />
      <PosHeldOrdersSheet
        open={ui.heldSheetOpen}
        onOpenChange={ui.setHeldSheetOpen}
        orders={cart.heldOrders}
        onRestore={(id) => {
          if (!cart.restoreHeldOrder(id)) return
          ui.setMobileTab('cart')
          toast.info('Pesanan tertahan dibuka kembali.')
        }}
        onDelete={(id) => {
          cart.removeHeldOrder(id)
          toast.info('Pesanan tertahan dihapus.')
        }}
      />
      <PosHistorySheet
        open={ui.historySheetOpen}
        onOpenChange={ui.setHistorySheetOpen}
        canVoid={props.canVoid}
        voidPending={mutations.voidTransaction.isPending}
        onViewReceipt={ui.setReceipt}
        onVoid={async (txId, reason, refundOutsideDrawer) => {
          await mutations.voidTransaction.mutateAsync({ txId, reason, refundOutsideDrawer })
        }}
      />
      <PosLineDialog
        target={props.lineTarget}
        optionGroups={props.optionGroups}
        onClose={() => props.setLineTarget(null)}
        onSubmit={(target, selection) =>
          target.line
            ? cart.replaceLine(target.line.key, selection)
            : cart.addLine(target.product, selection)
        }
      />
      <OpenShiftDialog
        open={ui.openShiftModal}
        pending={mutations.openShift.isPending}
        onOpenChange={ui.setOpenShiftModal}
        onSubmit={async (values) => {
          await mutations.openShift.mutateAsync(values)
        }}
      />
      <CloseShiftDialog
        shift={ui.closeShiftModal ? props.activeShift : null}
        pending={mutations.closeShift.isPending}
        onOpenChange={ui.setCloseShiftModal}
        onSubmit={async (values) => {
          await mutations.closeShift.mutateAsync(values)
        }}
      />
      <PosReceiptDialog
        transaction={ui.receipt}
        isNewSale={ui.isNewSale}
        onClose={ui.closeReceipt}
      />
    </>
  )
}
