'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CheckCircleIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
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
import { useDecideProposalMutation, useProposalsQuery } from '@/features/approvals'
import {
  StockAdjustSheet,
  useCatalogMutations,
  useProductsQuery,
  type ProductItem
} from '@/features/catalog'
import { formatIdr } from '@/shared/format'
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

export function QuickApprovalReviewHost({
  proposalId,
  onClose
}: {
  proposalId?: string
  onClose: () => void
}) {
  const routes = useDashboardRoutes()
  const proposalsQuery = useProposalsQuery({ status: 'pending', limit: 10 }, true)
  const decideMutation = useDecideProposalMutation()
  const items = proposalsQuery.data?.items ?? []
  const focused = proposalId ? items.filter((item) => item.id === proposalId) : items.slice(0, 5)
  const displayItems = focused.length > 0 ? focused : items.slice(0, 5)

  return (
    <Sheet
      open
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
    >
      <SheetContent side="right">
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
            <ItemGroup>
              {displayItems.map((item) => (
                <Item key={item.id} variant="outline" className="flex-col items-stretch gap-3">
                  <ItemContent>
                    <ItemTitle className="flex flex-wrap items-center gap-2">
                      <CheckCircleIcon
                        weight="duotone"
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      <span>{item.title}</span>
                    </ItemTitle>
                    <ItemDescription className="line-clamp-none">
                      {item.rationaleSummary}
                    </ItemDescription>
                    {item.estimatedImpactIdr > 0 && (
                      <Badge variant="secondary" className="mt-1 w-fit type-numeric">
                        Perkiraan nilai: {formatIdr(item.estimatedImpactIdr)}
                      </Badge>
                    )}
                  </ItemContent>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={decideMutation.isPending}
                      onClick={() =>
                        decideMutation.mutate(
                          { proposalId: item.id, decision: 'reject' },
                          { onSuccess: () => displayItems.length === 1 && onClose() }
                        )
                      }
                    >
                      Tolak
                    </Button>
                    <Button
                      type="button"
                      disabled={decideMutation.isPending}
                      onClick={() =>
                        decideMutation.mutate(
                          { proposalId: item.id, decision: 'approve' },
                          { onSuccess: () => displayItems.length === 1 && onClose() }
                        )
                      }
                    >
                      {decideMutation.isPending ? 'Memproses…' : 'Setujui'}
                    </Button>
                  </div>
                </Item>
              ))}
            </ItemGroup>
          )}
        </div>
        <SheetFooter className="flex-row justify-between gap-2">
          <Link
            href={routes.APPROVALS}
            onClick={onClose}
            className={cn(buttonVariants({ variant: 'outline' }))}
          >
            Buka Perlu Keputusan
          </Link>
          <Button type="button" variant="ghost" onClick={onClose}>
            Tutup
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
