'use client'

import Link from 'next/link'
import {
  CheckCircleIcon,
  ForkKnifeIcon,
  PackageIcon,
  WarningCircleIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { useQuickActions } from '@/components/layout/quick-action-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatIdr } from '@/shared/format'
import { cn } from 'cn'
import type { OverviewInsight, OverviewLowStockProduct, OverviewProposal } from '../types'

type AttentionEntry = {
  id: string
  targetId: string
  kind: 'approval' | 'stock' | 'insight'
  isRawMaterial?: boolean
  title: string
  detail: string
  href: string
  badgeLabel: string
}

function AttentionRowActions({
  item,
  canManageStock,
  canCreateOrder
}: {
  item: AttentionEntry
  canManageStock: boolean
  canCreateOrder: boolean
}) {
  const { openQuickAction } = useQuickActions()

  if (item.kind === 'approval') {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => openQuickAction({ kind: 'approval-review', proposalId: item.targetId })}
      >
        Tinjau
      </Button>
    )
  }

  if (item.kind === 'stock' && (canManageStock || canCreateOrder)) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {canManageStock && (
          <Button
            type="button"
            variant="outline"
            onClick={() => openQuickAction({ kind: 'stock-adjust', productId: item.targetId })}
          >
            Ubah Stok
          </Button>
        )}
        {canCreateOrder && (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              openQuickAction({ kind: 'purchase-order', prefill: { productId: item.targetId } })
            }
          >
            Belanja Stok
          </Button>
        )}
      </div>
    )
  }

  return (
    <Link href={item.href} className={cn(buttonVariants({ variant: 'outline' }))}>
      Buka
    </Link>
  )
}

function buildAttentionEntries(
  proposals: readonly OverviewProposal[],
  lowStock: readonly OverviewLowStockProduct[],
  insights: readonly OverviewInsight[],
  routes: ReturnType<typeof useDashboardRoutes>
): AttentionEntry[] {
  return [
    ...proposals.slice(0, 2).map((item) => ({
      id: `p-${item.id}`,
      targetId: item.id,
      kind: 'approval' as const,
      title: item.title,
      detail:
        item.estimatedImpactIdr > 0
          ? `Perkiraan nilai: ${formatIdr(item.estimatedImpactIdr)}`
          : 'Menunggu keputusanmu sebelum dijalankan',
      href: routes.APPROVALS,
      badgeLabel: 'Perlu keputusan'
    })),
    ...lowStock.slice(0, 2).map((item) => {
      const isRaw = item.itemType === 'raw_material'
      return {
        id: `s-${item.id}`,
        targetId: item.id,
        kind: 'stock' as const,
        isRawMaterial: isRaw,
        title: `${isRaw ? 'Bahan' : 'Menu'} ${item.name} menipis`,
        detail: `Tersisa ${item.availableQty} ${item.unit} (batas aman ${item.minStockThreshold} ${item.unit})`,
        href: isRaw ? routes.PRODUCTS_RAW : routes.PRODUCTS,
        badgeLabel: isRaw ? 'Bahan baku' : 'Menu jual'
      }
    }),
    ...insights.slice(0, 2).map((item) => ({
      id: `i-${item.id}`,
      targetId: item.id,
      kind: 'insight' as const,
      title: item.title,
      detail: item.summaryText,
      href: routes.APPROVAL_HISTORY,
      badgeLabel: item.severity === 'critical' ? 'Penting' : 'Info'
    }))
  ].slice(0, 5)
}

export function OverviewActionList({
  proposals,
  lowStock,
  insights,
  isLoading = false,
  isError = false,
  onRetry,
  canManageStock = false,
  canCreateOrder = false
}: {
  proposals: readonly OverviewProposal[]
  lowStock: readonly OverviewLowStockProduct[]
  insights: readonly OverviewInsight[]
  isLoading?: boolean
  isError?: boolean
  onRetry?: () => void
  canManageStock?: boolean
  canCreateOrder?: boolean
}) {
  const routes = useDashboardRoutes()
  if (isLoading && proposals.length === 0 && lowStock.length === 0 && insights.length === 0) {
    return <DataLoadingState rows={3} />
  }
  if (isError && proposals.length === 0 && lowStock.length === 0 && insights.length === 0) {
    return <DataErrorState onRetry={onRetry} />
  }
  const items = buildAttentionEntries(proposals, lowStock, insights, routes)

  if (items.length === 0) {
    return (
      <DataEmptyState
        title="Semua terlihat rapi hari ini"
        description="Belum ada stok menipis atau saran yang menunggu jawabanmu."
      />
    )
  }

  return (
    <Card className="block gap-0 overflow-hidden rounded-2xl p-0">
      <ul className="flex flex-col divide-y divide-border">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5"
          >
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg',
                  item.kind === 'approval'
                    ? 'bg-brand-accent/10 text-brand-accent'
                    : item.kind === 'stock'
                      ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      : 'bg-secondary text-muted-foreground'
                )}
              >
                {item.kind === 'approval' ? (
                  <CheckCircleIcon weight="duotone" className="size-4.5" aria-hidden="true" />
                ) : item.kind === 'stock' ? (
                  item.isRawMaterial ? (
                    <PackageIcon weight="duotone" className="size-4.5" aria-hidden="true" />
                  ) : (
                    <ForkKnifeIcon weight="duotone" className="size-4.5" aria-hidden="true" />
                  )
                ) : (
                  <WarningCircleIcon weight="duotone" className="size-4.5" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-semibold text-foreground">{item.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">{item.badgeLabel}</span>
                  {' · '}
                  {item.detail}
                </p>
              </div>
            </div>
            <AttentionRowActions
              item={item}
              canManageStock={canManageStock}
              canCreateOrder={canCreateOrder}
            />
          </li>
        ))}
      </ul>
    </Card>
  )
}
