'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowRightIcon, CheckIcon, MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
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
  productId,
  onClose
}: {
  productId?: string
  onClose: () => void
}) {
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<ProductItem | null>(null)
  const productsQuery = useProductsQuery({ limit: 100 }, true)
  const mutations = useCatalogMutations()
  const items = productsQuery.data?.items ?? []
  const resolvedProduct =
    picked ?? (productId ? (items.find((p) => p.id === productId) ?? null) : null)

  if (resolvedProduct) {
    return (
      <StockAdjustSheet
        product={resolvedProduct}
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
        pending={mutations.adjustStock.isPending}
        onAdjust={async (id, qtyDelta, reason) => {
          await mutations.adjustStock.mutateAsync({ id, qtyDelta, reason })
        }}
      />
    )
  }

  const normalized = search.trim().toLowerCase()
  const filtered = normalized
    ? items.filter((item) => item.name.toLowerCase().includes(normalized))
    : items

  return (
    <Sheet
      open
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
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
  )
}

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
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline">{AI_ACTION_TYPE_LABELS[item.actionType]}</Badge>
            <Badge variant="secondary">Tier {item.riskTier}</Badge>
          </div>
          <CardTitle className="text-base">{item.title}</CardTitle>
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
          <CheckIcon weight="duotone" data-icon="inline-start" aria-hidden="true" />
          <span>{pending ? 'Memproses…' : 'Setujui'}</span>
        </Button>
      </CardFooter>
    </Card>
  )
}

export function QuickApprovalReviewHost({
  proposalId,
  onClose
}: {
  proposalId?: string
  onClose: () => void
}) {
  const routes = useDashboardRoutes()
  const proposalsQuery = useProposalsQuery({ status: 'pending_approval', limit: 10 }, true)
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
      open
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
