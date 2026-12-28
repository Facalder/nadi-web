'use client'

import { useState } from 'react'
import { useQuickActions, type QuickOrderPrefill } from '@/components/layout/quick-action-context'
import {
  QuickApprovalReviewHost,
  QuickStockAdjustHost
} from '@/components/layout/quick-action-review-sheets'
import { CloseShiftDialog, OpenShiftDialog } from '@/components/layout/shift-dialogs'
import {
  PoFormSheet,
  ProductFormSheet,
  useCatalogMutations,
  useProductsQuery,
  useSuppliersQuery
} from '@/features/catalog'
import { CustomerFormSheet, useCustomerMutations } from '@/features/customers'
import { CashflowFormSheet, useFinanceMutations, useShiftsQuery } from '@/features/finance'

function QuickCashflowHost({
  open,
  entryType,
  shiftId,
  onClose
}: {
  open: boolean
  entryType: 'expense' | 'other_income'
  shiftId?: string | null
  onClose: () => void
}) {
  const shiftsQuery = useShiftsQuery({ status: 'open', limit: 1 }, open && shiftId === undefined)
  const finance = useFinanceMutations()
  const activeShiftId = shiftId !== undefined ? shiftId : (shiftsQuery.data?.items[0]?.id ?? null)

  return (
    <CashflowFormSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      defaultEntryType={entryType}
      activeShiftId={activeShiftId}
      pending={finance.addCashflow.isPending}
      onSave={async (payload) => {
        await finance.addCashflow.mutateAsync(payload)
      }}
    />
  )
}

function QuickPurchaseOrderHost({
  open,
  prefill,
  onClose
}: {
  open: boolean
  prefill?: QuickOrderPrefill
  onClose: () => void
}) {
  const suppliers = useSuppliersQuery({ limit: 100 }, open)
  const products = useProductsQuery({ limit: 100 }, open)
  const mutations = useCatalogMutations()
  const matchedProduct = prefill?.productId
    ? products.data?.items.find((p) => p.id === prefill.productId)
    : undefined
  const resolvedPrefill = prefill
    ? {
        supplierId: prefill.supplierId ?? '',
        productId: prefill.productId ?? '',
        qtyOrdered: prefill.qtyOrdered ?? 10,
        unitCostIdr: prefill.unitCostIdr ?? matchedProduct?.costPriceIdr ?? 0
      }
    : undefined

  return (
    <PoFormSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      suppliers={suppliers.data?.items ?? []}
      suppliersStatus={suppliers.status}
      products={products.data?.items ?? []}
      productsStatus={products.status}
      pending={mutations.createPo.isPending}
      prefill={resolvedPrefill}
      onCreate={async (payload) => {
        await mutations.createPo.mutateAsync(payload)
      }}
    />
  )
}

function QuickShiftCloseHost({ open, onClose }: { open: boolean; onClose: () => void }) {
  const shiftsQuery = useShiftsQuery({ status: 'open', limit: 1 }, open)
  const finance = useFinanceMutations()
  const activeShift = shiftsQuery.data?.items[0] ?? null
  const [lastShift, setLastShift] = useState(activeShift)

  if (open && activeShift && activeShift !== lastShift) {
    setLastShift(activeShift)
  }

  return (
    <CloseShiftDialog
      open={open && Boolean(activeShift)}
      shift={open && activeShift ? activeShift : lastShift}
      pending={finance.closeShift.isPending}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      onSubmit={async (values) => {
        await finance.closeShift.mutateAsync(values)
      }}
    />
  )
}

export function QuickActionPanels() {
  const { activeAction, closeQuickAction } = useQuickActions()
  const catalog = useCatalogMutations()
  const customers = useCustomerMutations()
  const finance = useFinanceMutations()
  const onOpenChange = (next: boolean) => {
    if (!next) closeQuickAction()
  }

  return (
    <>
      <QuickCashflowHost
        open={activeAction?.kind === 'cashflow'}
        entryType={
          activeAction?.kind === 'cashflow' ? (activeAction.entryType ?? 'expense') : 'expense'
        }
        shiftId={activeAction?.kind === 'cashflow' ? activeAction.shiftId : undefined}
        onClose={closeQuickAction}
      />
      <QuickStockAdjustHost
        open={activeAction?.kind === 'stock-adjust'}
        productId={activeAction?.kind === 'stock-adjust' ? activeAction.productId : undefined}
        onClose={closeQuickAction}
      />
      <ProductFormSheet
        open={activeAction?.kind === 'product-create'}
        onOpenChange={onOpenChange}
        editing={null}
        pending={catalog.saveProduct.isPending}
        onSave={async (payload) => {
          await catalog.saveProduct.mutateAsync({ payload })
        }}
      />
      <QuickPurchaseOrderHost
        open={activeAction?.kind === 'purchase-order'}
        prefill={activeAction?.kind === 'purchase-order' ? activeAction.prefill : undefined}
        onClose={closeQuickAction}
      />
      <CustomerFormSheet
        open={activeAction?.kind === 'customer-create'}
        onOpenChange={onOpenChange}
        editing={null}
        pending={customers.saveCustomer.isPending}
        onSave={async (payload) => {
          await customers.saveCustomer.mutateAsync({ payload })
        }}
      />
      <OpenShiftDialog
        open={activeAction?.kind === 'shift-open'}
        pending={finance.openShift.isPending}
        onOpenChange={onOpenChange}
        onSubmit={async (values) => {
          await finance.openShift.mutateAsync(values)
        }}
      />
      <QuickShiftCloseHost open={activeAction?.kind === 'shift-close'} onClose={closeQuickAction} />
      <QuickApprovalReviewHost
        open={activeAction?.kind === 'approval-review'}
        proposalId={activeAction?.kind === 'approval-review' ? activeAction.proposalId : undefined}
        onClose={closeQuickAction}
      />
    </>
  )
}
