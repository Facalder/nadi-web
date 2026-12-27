'use client'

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
  entryType,
  shiftId,
  onClose
}: {
  entryType: 'expense' | 'other_income'
  shiftId?: string | null
  onClose: () => void
}) {
  const shiftsQuery = useShiftsQuery({ status: 'open', limit: 1 }, shiftId === undefined)
  const finance = useFinanceMutations()
  const activeShiftId = shiftId !== undefined ? shiftId : (shiftsQuery.data?.items[0]?.id ?? null)

  return (
    <CashflowFormSheet
      open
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
  prefill,
  onClose
}: {
  prefill?: QuickOrderPrefill
  onClose: () => void
}) {
  const suppliers = useSuppliersQuery({ limit: 100 }, true)
  const products = useProductsQuery({ limit: 100 }, true)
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
      open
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

function QuickShiftCloseHost({ onClose }: { onClose: () => void }) {
  const shiftsQuery = useShiftsQuery({ status: 'open', limit: 1 }, true)
  const finance = useFinanceMutations()
  const activeShift = shiftsQuery.data?.items[0] ?? null

  return (
    <CloseShiftDialog
      shift={activeShift}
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

export function QuickActionSheets() {
  const { activeAction, closeQuickAction } = useQuickActions()
  const catalog = useCatalogMutations()
  const customers = useCustomerMutations()
  const finance = useFinanceMutations()

  if (!activeAction) return null

  if (activeAction.kind === 'cashflow') {
    return (
      <QuickCashflowHost
        entryType={activeAction.entryType ?? 'expense'}
        shiftId={activeAction.shiftId}
        onClose={closeQuickAction}
      />
    )
  }

  if (activeAction.kind === 'stock-adjust') {
    return <QuickStockAdjustHost productId={activeAction.productId} onClose={closeQuickAction} />
  }

  if (activeAction.kind === 'product-create') {
    return (
      <ProductFormSheet
        open
        onOpenChange={(next) => {
          if (!next) closeQuickAction()
        }}
        editing={null}
        pending={catalog.saveProduct.isPending}
        onSave={async (payload) => {
          await catalog.saveProduct.mutateAsync({ payload })
        }}
      />
    )
  }

  if (activeAction.kind === 'purchase-order') {
    return <QuickPurchaseOrderHost prefill={activeAction.prefill} onClose={closeQuickAction} />
  }

  if (activeAction.kind === 'customer-create') {
    return (
      <CustomerFormSheet
        open
        onOpenChange={(next) => {
          if (!next) closeQuickAction()
        }}
        editing={null}
        pending={customers.saveCustomer.isPending}
        onSave={async (payload) => {
          await customers.saveCustomer.mutateAsync({ payload })
        }}
      />
    )
  }

  if (activeAction.kind === 'shift-open') {
    return (
      <OpenShiftDialog
        open
        pending={finance.openShift.isPending}
        onOpenChange={(next) => {
          if (!next) closeQuickAction()
        }}
        onSubmit={async (values) => {
          await finance.openShift.mutateAsync(values)
        }}
      />
    )
  }

  if (activeAction.kind === 'shift-close') {
    return <QuickShiftCloseHost onClose={closeQuickAction} />
  }

  if (activeAction.kind === 'approval-review') {
    return (
      <QuickApprovalReviewHost proposalId={activeAction.proposalId} onClose={closeQuickAction} />
    )
  }

  return null
}
