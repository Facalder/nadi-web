'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  ArrowRightIcon,
  CheckCircleIcon,
  ClipboardTextIcon,
  MagnifyingGlassIcon,
  XIcon
} from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import {
  ProposalBreakdown,
  useDecideProposalMutation,
  useProposalsQuery
} from '@/features/approvals'
import {
  StockAdjustSheet,
  useCatalogMutations,
  useProductsQuery,
  type ProductItem
} from '@/features/catalog'
import { AI_ACTION_TYPE_LABELS, formatIdr } from '@/shared/format'
import { cn } from 'cn'

export function QuickStockAdjustHost({
  open,
  productId,
  onClose
}: {
  open: boolean
  productId?: string
  onClose: () => void
}) {
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<ProductItem | null>(null)
  const [lastProduct, setLastProduct] = useState<ProductItem | null>(null)
  const productsQuery = useProductsQuery({ limit: 100 }, open)
  const mutations = useCatalogMutations()
  const items = productsQuery.data?.items ?? []
  const resolvedProduct =
    picked ?? (productId ? (items.find((p) => p.id === productId) ?? null) : null)

  useEffect(() => {
    if (open) return
    const timer = window.setTimeout(() => {
      setPicked(null)
      setSearch('')
    }, 320)
    return () => window.clearTimeout(timer)
  }, [open])

  if (open && resolvedProduct && resolvedProduct !== lastProduct) {
    setLastProduct(resolvedProduct)
  }

  const normalized = search.trim().toLowerCase()
  const filtered = normalized
    ? items.filter((item) => item.name.toLowerCase().includes(normalized))
    : items

  const close = (next: boolean) => {
    if (!next) onClose()
  }

  return (
    <>
      <Sheet open={open && !resolvedProduct} onOpenChange={close}>
        <SheetContent side="right">
          <SheetHeader>
            <SheetTitle>Pilih menu atau bahan</SheetTitle>
            <SheetDescription>
              Pilih item yang stoknya ingin kamu tambah atau kurangi.
            </SheetDescription>
          </SheetHeader>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5">
            <InputGroup>
              <InputGroupAddon align="inline-start">
                <MagnifyingGlassIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                name="quick-stock-product-search"
                autoComplete="off"
                placeholder="Cari nama menu atau bahan…"
                aria-label="Cari menu atau bahan"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </InputGroup>
            {productsQuery.isPending ? (
              <DataLoadingState rows={4} />
            ) : productsQuery.isError ? (
              <DataErrorState onRetry={() => void productsQuery.refetch()} />
            ) : filtered.length === 0 ? (
              <DataEmptyState
                title="Menu atau bahan tidak ditemukan"
                description="Coba kata kunci lain atau tambah menu baru dulu."
              />
            ) : (
              <ItemGroup>
                {filtered.slice(0, 20).map((item) => (
                  <Item key={item.id} variant="outline" role="listitem">
                    <ItemContent>
                      <ItemTitle>{item.name}</ItemTitle>
                      <ItemDescription>
                        Sisa {item.stockQty} {item.unit}
                      </ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button type="button" variant="outline" onClick={() => setPicked(item)}>
                        Ubah Stok
                      </Button>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <StockAdjustSheet
        open={open && Boolean(resolvedProduct)}
        product={open && resolvedProduct ? resolvedProduct : lastProduct}
        onOpenChange={close}
        pending={mutations.adjustStock.isPending}
        onAdjust={async (id, qtyDelta, reason) => {
          await mutations.adjustStock.mutateAsync({ id, qtyDelta, reason })
        }}
      />
    </>
  )
}

const RISK_LABELS = ['Dampak rendah', 'Dampak sedang', 'Dampak tinggi'] as const
const formatRiskLabel = (tier: number) => RISK_LABELS[Math.min(Math.max(tier, 1), 3) - 1]

function QuickProposalCard({
  item,
  pending,
  onDecide
}: {
  item: NonNullable<ReturnType<typeof useProposalsQuery>['data']>['items'][number]
  pending: boolean
  onDecide: (id: string, decision: 'approve' | 'reject') => void
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-accent/10 text-brand-accent"
          >
            <ClipboardTextIcon weight="duotone" className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <CardTitle className="text-base">{item.title}</CardTitle>
            <p className="text-xs text-muted-foreground">
              {AI_ACTION_TYPE_LABELS[item.actionType]} · {formatRiskLabel(item.riskTier)}
            </p>
          </div>
        </div>
        {item.estimatedImpactIdr > 0 && (
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Total</p>
            <p className="type-numeric font-heading text-sm font-bold text-foreground">
              {formatIdr(item.estimatedImpactIdr)}
            </p>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm leading-relaxed text-muted-foreground">{item.rationaleSummary}</p>
        <ProposalBreakdown item={item} />
      </CardContent>
      <CardFooter className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={pending}
          onClick={() => onDecide(item.id, 'reject')}
        >
          <XIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>Tolak</span>
        </Button>
        <Button type="button" disabled={pending} onClick={() => onDecide(item.id, 'approve')}>
          <CheckCircleIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>{pending ? 'Memproses…' : 'Setujui'}</span>
        </Button>
      </CardFooter>
    </Card>
  )
}

export function QuickApprovalReviewHost({
  open,
  proposalId,
  onClose
}: {
  open: boolean
  proposalId?: string
  onClose: () => void
}) {
  const routes = useDashboardRoutes()
  const proposalsQuery = useProposalsQuery({ status: 'pending_approval', limit: 10 }, open)
  const decideMutation = useDecideProposalMutation()
  const [pendingId, setPendingId] = useState<string | null>(null)
  const items = proposalsQuery.data?.items ?? []
  const focused = proposalId ? items.filter((item) => item.id === proposalId) : items.slice(0, 5)
  const displayItems = focused.length > 0 ? focused : items.slice(0, 5)

  function handleDecide(id: string, decision: 'approve' | 'reject') {
    setPendingId(id)
    decideMutation.mutate(
      { proposalId: id, decision },
      {
        onSuccess: () => {
          if (displayItems.length === 1) onClose()
        },
        onSettled: () => setPendingId(null)
      }
    )
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <SheetContent side="right" size="lg">
        <SheetHeader>
          <SheetTitle>Tinjau saran asisten</SheetTitle>
          <SheetDescription>
            Periksa dampaknya lalu setujui atau tolak tanpa meninggalkan halaman ini.
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5">
          {proposalsQuery.isPending ? (
            <DataLoadingState rows={3} />
          ) : proposalsQuery.isError ? (
            <DataErrorState onRetry={() => void proposalsQuery.refetch()} />
          ) : displayItems.length === 0 ? (
            <DataEmptyState
              title="Tidak ada saran menunggu"
              description="Semua saran asisten sudah kamu putuskan."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {displayItems.map((item) => (
                <QuickProposalCard
                  key={item.id}
                  item={item}
                  pending={pendingId === item.id}
                  onDecide={handleDecide}
                />
              ))}
            </div>
          )}
        </div>
        <SheetFooter className="flex-row justify-between gap-2">
          <Link
            href={routes.APPROVALS}
            onClick={onClose}
            className={cn(buttonVariants({ variant: 'outline' }), 'gap-1.5')}
          >
            <span>Buka Perlu Keputusan</span>
            <ArrowRightIcon weight="duotone" data-icon="inline-end" aria-hidden="true" />
          </Link>
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
