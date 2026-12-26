'use client'

import { useMemo, useState } from 'react'
import { toast } from '@/lib/toast'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { useAuthMeQuery } from '@/features/auth'
import { showApiErrorToast } from '@/lib/api-feedback'
import { hasPermission, type Permission } from '@/shared/permissions'
import {
  useOpenPosShiftQuery,
  usePosCategoriesQuery,
  usePosConfigQuery,
  usePosMutations,
  usePosOptionGroupsQuery,
  usePosProductsQuery,
  usePosPromosQuery
} from '../hooks/use-pos'
import { usePosCartState } from '../hooks/use-pos-cart'
import { usePosOverlays } from '../hooks/use-pos-overlays'
import { useStockGate } from '../hooks/use-stock-gate'
import type { PosOptionGroup, PosProductItem, PosPromoItem } from '../types'
import { PosCartPane } from './pos-cart-pane'
import { PosCatalogPane } from './pos-catalog-pane'
import type { PosLineTarget } from './pos-line-dialog'
import { PosOverlays } from './pos-overlays'
import { PosShiftStatusBar, PosSplitWorkspace } from './pos-view-parts'

const NO_PRODUCTS: readonly PosProductItem[] = []
const NO_CHARGES = { taxRateBps: 0, serviceRateBps: 0 }
const NO_GROUPS: readonly PosOptionGroup[] = []
const NO_CATEGORIES: readonly { name: string }[] = []

function filterActivePromos(promos: readonly PosPromoItem[], now: number): PosPromoItem[] {
  return promos.filter((promo) => {
    const start = Date.parse(promo.startsAt)
    const end = Date.parse(promo.endsAt)
    return promo.isActive && now >= start && now <= end
  })
}

function useEligiblePromos(promos: readonly PosPromoItem[] | undefined) {
  const [mountedAt] = useState(() => Date.now())
  return useMemo(() => filterActivePromos(promos ?? [], mountedAt), [promos, mountedAt])
}

function usePosDataSources(permissions: readonly Permission[]) {
  const canTransact = hasPermission(permissions, 'pos:transact')
  const canShift = hasPermission(permissions, 'pos:shift')
  const canVoid = hasPermission(permissions, 'pos:void')
  const canReadCustomers = hasPermission(permissions, 'customers:read')
  const canManageCustomers = hasPermission(permissions, 'customers:manage')
  const canCashflow = hasPermission(permissions, 'cashflow:manage')
  const productsQuery = usePosProductsQuery(hasPermission(permissions, 'products:read'))
  const categoriesQuery = usePosCategoriesQuery(hasPermission(permissions, 'products:read'))
  const groupsQuery = usePosOptionGroupsQuery(hasPermission(permissions, 'products:read'))
  const configQuery = usePosConfigQuery(canTransact)
  const promosQuery = usePosPromosQuery(hasPermission(permissions, 'promos:read'))
  const shiftQuery = useOpenPosShiftQuery(canShift)
  return {
    canTransact,
    canShift,
    canVoid,
    canReadCustomers,
    canManageCustomers,
    canCashflow,
    productsQuery,
    categoriesQuery,
    groupsQuery,
    configQuery,
    promosQuery,
    shiftQuery
  }
}

export function PosView() {
  const meQuery = useAuthMeQuery(true)
  const { openQuickAction } = useQuickActions()
  const permissions = meQuery.data?.activeWorkspace?.effectivePermissions ?? []
  const src = usePosDataSources(permissions)
  const mutations = usePosMutations()
  const activeShift = src.shiftQuery.data?.items[0] ?? null
  const ui = usePosOverlays()
  const [lineTarget, setLineTarget] = useState<PosLineTarget | null>(null)

  const eligiblePromos = useEligiblePromos(src.promosQuery.data?.items)
  const products = src.productsQuery.data ?? NO_PRODUCTS
  const optionGroups = src.groupsQuery.data ?? NO_GROUPS
  const catalogQueries = [src.productsQuery, src.groupsQuery, src.configQuery]
  const cart = usePosCartState({
    cartKey: `${meQuery.data?.user.id}:${meQuery.data?.activeWorkspace?.workspaceId}`,
    products,
    optionGroups,
    promos: eligiblePromos,
    rates: src.configQuery.data ?? NO_CHARGES
  })

  const stock = useStockGate(cart.buildCheckoutPayload(null).items, {
    onPassed: () => ui.setPaymentModalOpen(true),
    onShort: () => void src.productsQuery.refetch()
  })

  async function handleCheckout() {
    if (cart.lines.length === 0 || mutations.checkout.isPending) return
    try {
      const result = await mutations.checkout.mutateAsync(
        cart.buildCheckoutPayload(activeShift?.id ?? null)
      )
      ui.completeSale(result)
      cart.clearCart()
    } catch (error) {
      showApiErrorToast(error)
      void src.configQuery.refetch()
      void src.productsQuery.refetch()
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PosShiftStatusBar
        canShift={src.canShift}
        canCashflow={src.canCashflow}
        activeShift={activeShift}
        heldCount={cart.heldOrders.length}
        onOpenShift={() => ui.setOpenShiftModal(true)}
        onCloseShift={() => ui.setCloseShiftModal(true)}
        onOpenHeld={() => ui.setHeldSheetOpen(true)}
        onOpenHistory={() => ui.setHistorySheetOpen(true)}
        onOpenCashOut={() =>
          openQuickAction({
            kind: 'cashflow',
            entryType: 'expense',
            shiftId: activeShift?.id ?? null
          })
        }
      />
      <PosSplitWorkspace
        totalItemsCount={cart.totalItemsCount}
        totalIdr={cart.totalIdr}
        mobileTab={ui.mobileTab}
        onMobileTabChange={ui.setMobileTab}
        catalogNode={
          <PosCatalogPane
            products={products}
            categoryOrder={src.categoriesQuery.data ?? NO_CATEGORIES}
            isLoading={src.productsQuery.isPending || src.groupsQuery.isPending}
            isError={catalogQueries.some((query) => query.isLoadingError)}
            isStale={catalogQueries.some((query) => query.isRefetchError)}
            onRetry={() => void Promise.all(catalogQueries.map((query) => query.refetch()))}
            cartQtyByProductId={cart.cartQtyMap}
            onAddProduct={(product) =>
              product.optionGroupIds.length > 0
                ? setLineTarget({ product, line: null })
                : cart.addLine(product, { options: [], note: null })
            }
          />
        }
        cartNode={
          <PosCartPane
            cart={cart}
            promos={eligiblePromos}
            canTransact={src.canTransact && src.configQuery.isSuccess}
            canReadCustomers={src.canReadCustomers}
            canManageCustomers={src.canManageCustomers}
            createCustomerPending={mutations.createQuickCustomer.isPending}
            pending={mutations.checkout.isPending}
            onCreateCustomer={(payload) => mutations.createQuickCustomer.mutateAsync(payload)}
            onEditLine={(line) => setLineTarget({ product: line.product, line })}
            onHold={() => {
              const held = cart.holdOrder()
              if (held) toast.info(`Pesanan "${held.label}" ditahan.`)
            }}
            checking={stock.checking}
            shortages={stock.shortages}
            onOpenPayment={stock.requestPayment}
          />
        }
      />
      <PosOverlays
        ui={ui}
        cart={cart}
        activeShift={activeShift}
        optionGroups={optionGroups}
        canShift={src.canShift}
        canTransact={src.canTransact && src.configQuery.isSuccess}
        canVoid={src.canVoid}
        mutations={mutations}
        lineTarget={lineTarget}
        setLineTarget={setLineTarget}
        onCheckout={() => void handleCheckout()}
      />
    </div>
  )
}
