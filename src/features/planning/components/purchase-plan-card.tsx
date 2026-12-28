import { PackageIcon } from '@phosphor-icons/react'
import { DataEmptyState } from '@/components/layout/state-views'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDateId, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import { cn } from 'cn'
import type { PurchasePlan, PurchasePlanItem } from '../types'

function formatShortDate(date: string): string {
  return formatDateId(date).replace(/\s+\d{4}$/, '')
}

function buildPurchaseMeta(item: PurchasePlanItem): string {
  const qty = (value: number) => `${formatNumberId(value)} ${PRODUCT_UNIT_LABELS[item.unit]}`
  return [
    `Sisa ${qty(item.stockQty)}`,
    item.runOutDate ? `Perkiraan habis ${formatShortDate(item.runOutDate)}` : null,
    `Beli ${qty(item.suggestedQty)}`,
    item.openOrderQty > 0 ? `Dipesan ${qty(item.openOrderQty)}` : null,
    item.supplierName
      ? `${item.supplierName} (${item.leadTimeDays} hr)`
      : `Kirim ${item.leadTimeDays} hari`
  ]
    .filter(Boolean)
    .join(' · ')
}

function PurchaseRow({
  item,
  today,
  isPrimary,
  onOrder
}: {
  item: PurchasePlanItem
  today: string
  isPrimary: boolean
  onOrder: ((item: PurchasePlanItem) => void) | null
}) {
  const isDue = item.orderByDate <= today
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-(--card-spacing) py-4">
      <div className="flex min-w-56 flex-1 items-start gap-3">
        <span
          aria-hidden="true"
          className={cn(
            'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg',
            isDue ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-icon-primary'
          )}
        >
          <PackageIcon weight="duotone" className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-heading text-sm font-semibold text-foreground">{item.name}</span>
            <Badge variant={isDue ? 'destructive' : 'secondary'}>
              {isDue ? 'Beli hari ini' : `Paling lambat ${formatShortDate(item.orderByDate)}`}
            </Badge>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{buildPurchaseMeta(item)}</p>
        </div>
      </div>
      {onOrder && (
        <Button
          type="button"
          variant={isPrimary ? 'default' : 'outline'}
          aria-label={`Buat Belanja Stok ${item.name}`}
          onClick={() => onOrder(item)}
          className="shrink-0"
        >
          Buat Belanja Stok
        </Button>
      )}
    </li>
  )
}

export function PurchasePlanCard({
  plan,
  onOrder
}: {
  plan: PurchasePlan
  onOrder: ((item: PurchasePlanItem) => void) | null
}) {
  return (
    <Card className="gap-0 pb-0">
      <CardHeader className="border-b border-border pb-(--card-spacing)">
        <CardTitle>Perlu dibeli</CardTitle>
        <CardDescription>
          {plan.hasSalesData
            ? 'Ringkasan 14 hari ke depan dari penjualan, stok, dan kalender.'
            : 'Belum ada penjualan tercatat. Bahan atau menu yang stoknya menipis tetap tampil di sini.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {plan.items.length > 0 ? (
          <ul className="divide-y divide-border">
            {plan.items.map((item, idx) => (
              <PurchaseRow
                key={item.productId}
                item={item}
                today={plan.today}
                isPrimary={idx === 0}
                onOrder={onOrder}
              />
            ))}
          </ul>
        ) : (
          <div className="p-(--card-spacing)">
            <DataEmptyState
              title="Belum ada yang perlu dibeli"
              description="Semua stok masih aman untuk rencana 14 hari ke depan."
              className="py-8"
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
