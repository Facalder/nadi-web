'use client'

import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Panel } from '@/components/ui/panel'
import type { CatalogBatchPayload } from '@/shared/catalog-batch-schemas'
import { formatIdr, formatNumberId } from '@/shared/format'
import { unitLabel } from './proposal-payload'

export function BatchMenusSection({
  menus,
  excluded,
  selectable,
  onToggleExclude
}: {
  menus: CatalogBatchPayload['newMenus']
  excluded: Set<string>
  selectable: boolean
  onToggleExclude?: (id: string) => void
}) {
  if (menus.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-xs font-medium text-muted-foreground">Menu baru & resep</h4>
      {menus.map((menu) => {
        const isExcluded = excluded.has(menu.id)
        return (
          <Panel key={menu.id} variant="muted" className={isExcluded ? 'p-3 opacity-50' : 'p-3'}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                {selectable && (
                  <Checkbox
                    aria-label={`Sertakan menu ${menu.name}`}
                    checked={!isExcluded}
                    onCheckedChange={() => onToggleExclude?.(menu.id)}
                  />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{menu.name}</p>
                  <p className="type-numeric text-xs text-muted-foreground">
                    {menu.category} · Jual {formatIdr(menu.sellPriceIdr)} · Modal{' '}
                    {formatIdr(menu.costPriceIdr)}
                  </p>
                </div>
              </div>
              <Badge variant="outline">
                {menu.completeRecipeForId ? 'Lengkapi resep' : 'Baru'}
              </Badge>
            </div>
            {menu.ingredients.length > 0 && (
              <ul className="mt-2 space-y-1 pl-6 text-xs text-muted-foreground">
                {menu.ingredients.map((line) => (
                  <li
                    key={`${menu.id}-${line.ingredientId}`}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="truncate">
                      {line.ingredientName} · {formatNumberId(line.qtyRequired)}{' '}
                      {unitLabel(line.unit)}
                    </span>
                    <Badge variant={line.isNewIngredient ? 'secondary' : 'outline'}>
                      {line.isNewIngredient ? 'Baru' : 'Sudah ada'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        )
      })}
    </div>
  )
}
