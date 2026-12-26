import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import { formatDateId, formatNumberId, PRODUCT_UNIT_LABELS } from '@/shared/format'
import type { PurchasePlan, PurchasePlanItem } from '../types'

function orderHref(base: string, item: PurchasePlanItem): string {
  const params = new URLSearchParams({
    barang: item.productId,
    jumlah: String(item.suggestedQty)
  })
  if (item.supplierId) params.set('pemasok', item.supplierId)
  return `${base}?${params.toString()}`
}

function PurchaseRow({
  item,
  today,
  orderBase
}: {
  item: PurchasePlanItem
  today: string
  orderBase: string | null
}) {
  const qty = (value: number) => `${formatNumberId(value)} ${PRODUCT_UNIT_LABELS[item.unit]}`
  const isDue = item.orderByDate <= today
  return (
    <Item variant="outline" role="listitem">
      <ItemContent className="min-w-52">
        <ItemTitle className="flex flex-wrap items-center gap-2">
          {item.name}
          <Badge variant={isDue ? 'destructive' : 'secondary'}>
            {isDue ? 'Beli hari ini' : `Beli paling lambat ${formatDateId(item.orderByDate)}`}
          </Badge>
        </ItemTitle>
        <ItemDescription className="line-clamp-none">
          Sisa {qty(item.stockQty)}
          {item.runOutDate && `, habis sekitar ${formatDateId(item.runOutDate)}`}. Saran beli{' '}
          <strong className="font-semibold text-foreground">{qty(item.suggestedQty)}</strong>
          {item.openOrderQty > 0 && ` (sudah dipesan ${qty(item.openOrderQty)})`}.
        </ItemDescription>
        <ItemDescription className="line-clamp-none">
          {item.supplierName
            ? `${item.supplierName}, kirim ${item.leadTimeDays} hari`
            : `Belum ada pemasok, dihitung kirim ${item.leadTimeDays} hari`}
        </ItemDescription>
      </ItemContent>
      {orderBase && (
        <ItemActions>
          <Link
            href={orderHref(orderBase, item)}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Buat Belanja Stok
          </Link>
        </ItemActions>
      )}
    </Item>
  )
}

export function PurchasePlanCard({
  plan,
  orderBase
}: {
  plan: PurchasePlan
  orderBase: string | null
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Perlu dibeli</CardTitle>
        <CardDescription>
          {plan.hasSalesData
            ? 'Dihitung dari penjualan, stok, dan kalender untuk 14 hari ke depan.'
            : 'Belum ada data penjualan, jadi kapan stok habis belum bisa dihitung. Yang sudah menyentuh batas minimum tetap tampil di sini.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {plan.items.length > 0 ? (
          <ItemGroup>
            {plan.items.map((item) => (
              <PurchaseRow
                key={item.productId}
                item={item}
                today={plan.today}
                orderBase={orderBase}
              />
            ))}
          </ItemGroup>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada yang perlu dibeli.</p>
        )}
      </CardContent>
    </Card>
  )
}
