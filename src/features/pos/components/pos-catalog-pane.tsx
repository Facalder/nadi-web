'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { MagnifyingGlassIcon, PlusIcon, XIcon } from '@phosphor-icons/react'
import { ProductImage } from '@/components/layout/product-image'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import {
  DataEmptyState,
  DataErrorState,
  DataLoadingState,
  StaleDataNotice
} from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatIdr, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { cn } from 'cn'
import { filterPosProducts, getOrderedCategories } from './pos-catalog-helpers'
import type { PosProductItem } from '../types'

const ALL_CATEGORY = '__all__'

function PosCatalogSearchBar({
  search,
  onSearchChange,
  onEnterSubmit,
  categories,
  activeCategory,
  totalCount,
  onCategoryChange
}: {
  search: string
  onSearchChange: (next: string) => void
  onEnterSubmit?: () => void
  categories: readonly string[]
  activeCategory: string
  totalCount: number
  onCategoryChange: (next: string) => void
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <InputGroup className="h-10">
        <InputGroupAddon align="inline-start">
          <MagnifyingGlassIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          name="pos-catalog-search"
          autoComplete="off"
          placeholder="Cari nama menu atau kode…"
          aria-label="Cari menu"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onEnterSubmit) {
              e.preventDefault()
              onEnterSubmit()
            }
          }}
        />
        {search && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Hapus pencarian menu"
              onClick={() => onSearchChange('')}
            >
              <XIcon aria-hidden="true" />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      {categories.length > 0 && (
        <Tabs value={activeCategory} onValueChange={(next) => onCategoryChange(String(next))}>
          <TabsList
            aria-label="Filter kategori menu"
            className="w-full justify-start overflow-x-auto sm:w-fit"
          >
            <TabsTrigger value={ALL_CATEGORY} className="min-h-9 flex-none px-3">
              Semua ({totalCount})
            </TabsTrigger>
            {categories.map((cat) => (
              <TabsTrigger key={cat} value={cat} className="min-h-9 flex-none px-3">
                {cat}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
    </div>
  )
}

function PosProductCard({
  product,
  inCart,
  onAdd
}: {
  product: PosProductItem
  inCart: number
  onAdd: (product: PosProductItem) => void
}) {
  const outOfStock = product.availableQty <= 0
  const reachedMax = inCart >= product.availableQty
  const lowStock = !outOfStock && product.availableQty <= product.minStockThreshold

  return (
    <Button
      variant="ghost"
      type="button"
      disabled={outOfStock || reachedMax}
      title={outOfStock ? 'Stok habis' : reachedMax ? 'Mencapai batas stok tersedia' : undefined}
      onClick={() => onAdd(product)}
      className={cn(
        'h-auto shrink items-stretch justify-start gap-0 p-0 font-normal whitespace-normal',
        'group flex flex-col overflow-hidden rounded-xl border text-left transition-[border-color,background-color,box-shadow,transform] duration-150 ease-[var(--ease-spring)] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98] active:duration-75 disabled:cursor-not-allowed disabled:opacity-55',
        inCart > 0
          ? 'border-primary/50 bg-primary/[0.04] inset-shadow-ui-surface dark:bg-primary/10'
          : 'border-border bg-card inset-shadow-ui-surface hover:border-primary/35'
      )}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-border/60">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          sizes="(max-width: 640px) 50vw, 25vw"
          showFallbackMessage
          className="size-full"
          imageClassName="transition-transform duration-300 ease-[var(--ease-fluid)] group-hover:scale-[1.03]"
        />
        {inCart > 0 ? (
          <Badge variant="default" className="type-numeric absolute top-2 right-2">
            ×{inCart}
          </Badge>
        ) : (
          <span
            aria-hidden="true"
            className="absolute top-2 right-2 inline-flex size-6 items-center justify-center rounded-md border border-border/80 bg-background/90 inset-shadow-btn-surface backdrop-blur-xs transition-[background-color,border-color,color,box-shadow] duration-150 group-hover:border-primary group-hover:bg-primary group-hover:inset-shadow-btn-default group-hover:[&_svg]:text-primary-foreground"
          >
            <PlusIcon className="size-3.5" aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col justify-between gap-2 p-3">
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm leading-snug font-semibold text-foreground">
            {product.name}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{product.category}</p>
        </div>
        <div className="flex items-baseline justify-between gap-2 pt-0.5">
          <span className="type-numeric text-sm font-semibold text-foreground">
            {formatIdr(product.sellPriceIdr)}
          </span>
          <span
            className={cn(
              'type-numeric text-xs',
              outOfStock || lowStock ? 'font-medium text-destructive' : 'text-muted-foreground'
            )}
          >
            {outOfStock ? 'Habis' : `${product.availableQty} ${PRODUCT_UNIT_LABELS[product.unit]}`}
          </span>
        </div>
      </div>
    </Button>
  )
}

export function PosCatalogPane({
  products,
  categoryOrder,
  isLoading,
  isError,
  isStale,
  onRetry,
  cartQtyByProductId,
  onAddProduct
}: {
  products: readonly PosProductItem[]
  categoryOrder: readonly { name: string }[]
  isLoading: boolean
  isError: boolean
  isStale: boolean
  onRetry: () => void
  cartQtyByProductId: ReadonlyMap<string, number>
  onAddProduct: (product: PosProductItem) => void
}) {
  const routes = useDashboardRoutes()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>(ALL_CATEGORY)

  const sellable = useMemo(
    () => products.filter((item) => item.isActive && item.itemType === 'finished_good'),
    [products]
  )

  const categories = useMemo(
    () => getOrderedCategories(sellable, categoryOrder),
    [sellable, categoryOrder]
  )

  const activeCategory =
    category === ALL_CATEGORY || categories.includes(category) ? category : ALL_CATEGORY

  const filtered = useMemo(
    () => filterPosProducts(sellable, activeCategory, ALL_CATEGORY, search),
    [sellable, activeCategory, search]
  )

  return (
    <div className="@container flex h-full min-h-0 flex-col gap-3 overflow-hidden p-4">
      <PosCatalogSearchBar
        search={search}
        onSearchChange={setSearch}
        onEnterSubmit={() => {
          const only = filtered.length === 1 ? filtered[0] : undefined
          if (only && only.availableQty > (cartQtyByProductId.get(only.id) ?? 0)) onAddProduct(only)
        }}
        categories={categories}
        activeCategory={activeCategory}
        totalCount={sellable.length}
        onCategoryChange={setCategory}
      />

      {isStale && !isError && (
        <StaleDataNotice
          message="Harga dan stok mungkin sudah berubah. Muat ulang sebelum menerima pembayaran."
          onRetry={onRetry}
        />
      )}

      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5 scroll-contain">
        {isLoading ? (
          <DataLoadingState variant="cards" />
        ) : isError ? (
          <DataErrorState onRetry={onRetry} />
        ) : sellable.length === 0 ? (
          <DataEmptyState
            title="Belum ada menu aktif"
            description="Tambahkan menu di Menu & Stok terlebih dahulu agar bisa dijual di kasir."
            action={
              <Link href={routes.PRODUCTS} className={cn(buttonVariants({ variant: 'default' }))}>
                Kelola Menu &amp; Stok
              </Link>
            }
          />
        ) : filtered.length === 0 ? (
          <DataEmptyState
            title="Menu tidak ditemukan"
            description="Coba kata kunci lain atau pilih kategori Semua."
            action={
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch('')
                  setCategory(ALL_CATEGORY)
                }}
              >
                Reset Pencarian
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-2.5 pb-2 @md:grid-cols-3 @xl:grid-cols-4">
            {filtered.map((product) => (
              <PosProductCard
                key={product.id}
                product={product}
                inCart={cartQtyByProductId.get(product.id) ?? 0}
                onAdd={onAddProduct}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
