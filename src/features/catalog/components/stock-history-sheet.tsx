'use client'

import { DataEmptyState, DataErrorState, DataLoadingState } from '@/components/layout/state-views'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import type { StockMovementType } from '@/shared/enums'
import { formatDateTimeId } from '@/shared/format'
import { cn } from 'cn'
import { useStockMovementsQuery } from '../hooks/use-stock'
import type { ProductItem, StockMovement } from '../types'

const STOCK_MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  pos_sale: 'Penjualan',
  pos_recipe_sale: 'Dipakai untuk resep',
  pos_void: 'Transaksi dibatalkan',
  po_receipt: 'Stok diterima',
  manual_adjustment: 'Ubah stok',
  ai_approved_adjustment: 'Saran asisten',
  import_seed: 'Impor data'
}

function MovementRow({ item, unit }: { item: StockMovement; unit: string }) {
  const isIncrease = item.qtyDelta > 0
  return (
    <li className="flex items-start justify-between gap-4 border-b border-border py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="font-medium text-foreground">
          {STOCK_MOVEMENT_TYPE_LABELS[item.movementType]}
        </p>
        {item.note && <p className="text-sm break-words text-foreground">{item.note}</p>}
        <p className="text-xs text-muted-foreground">
          {formatDateTimeId(item.createdAt)}
          {item.actorName && ` · ${item.actorName}`}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p
          className={cn(
            'type-numeric font-semibold',
            isIncrease ? 'text-emerald-700 dark:text-emerald-300' : 'text-destructive'
          )}
        >
          {isIncrease ? '+' : '−'}
          {Math.abs(item.qtyDelta)} {unit}
        </p>
        <p className="type-numeric text-xs text-muted-foreground">
          Sisa {item.qtyAfter} {unit}
        </p>
      </div>
    </li>
  )
}

function StockHistoryList({ product }: { product: ProductItem }) {
  const query = useStockMovementsQuery(product.id)
  const items = query.data?.pages.flatMap((page) => page.items) ?? []
  if (query.isPending) return <DataLoadingState />
  if (query.isError && items.length === 0) {
    return <DataErrorState onRetry={() => void query.refetch()} />
  }
  if (items.length === 0) {
    return (
      <DataEmptyState
        title="Belum ada perubahan stok"
        description="Penjualan, penerimaan belanja stok, dan ubah stok akan tercatat di sini."
      />
    )
  }
  return (
    <>
      <ol>
        {items.map((item) => (
          <MovementRow key={item.id} item={item} unit={product.unit} />
        ))}
      </ol>
      {query.hasNextPage && (
        <Button
          type="button"
          variant="outline"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? 'Memuat…' : 'Muat lebih banyak'}
        </Button>
      )}
    </>
  )
}

export function StockHistorySheet({
  product,
  onOpenChange
}: {
  product: ProductItem | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={Boolean(product)} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="sm:max-w-md">
        <SheetHeader className="border-b border-border">
          <SheetTitle>Riwayat stok: {product?.name ?? ''}</SheetTitle>
          <SheetDescription>
            {product && product.ingredients.length > 0
              ? 'Menu ini memakai resep, jadi penjualannya tercatat di riwayat tiap bahan.'
              : 'Semua penambahan dan pengurangan, dari yang terbaru.'}
          </SheetDescription>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-5">
          {product && <StockHistoryList product={product} />}
        </div>
      </SheetContent>
    </Sheet>
  )
}
