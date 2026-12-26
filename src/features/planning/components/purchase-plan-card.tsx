import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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

function PurchaseRow({
  item,
  today,
  onOrder
}: {
  item: PurchasePlanItem
  today: string
  onOrder: ((item: PurchasePlanItem) => void) | null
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
      {onOrder && (
        <ItemActions>
          <Button
            type="button"
            variant="outline"
            aria-label={`Buat Belanja Stok ${item.name}`}
            onClick={() => onOrder(item)}
          >
            Buat Belanja Stok
          </Button>
        </ItemActions>
      )}
    </Item>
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
              <PurchaseRow key={item.productId} item={item} today={plan.today} onOrder={onOrder} />
            ))}
          </ItemGroup>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada yang perlu dibeli.</p>
        )}
      </CardContent>
    </Card>
  )
}
