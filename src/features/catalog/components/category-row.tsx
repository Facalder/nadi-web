'use client'

import { useRouter } from 'next/navigation'
import { ArrowDownIcon, ArrowUpIcon } from '@phosphor-icons/react'
import { useDashboardRoutes } from '@/components/layout/dashboard-route-context'
import { Button } from '@/components/ui/button'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { getDefaultCategory } from '@/shared/constants'
import type { ProductCategory } from '../types'

function MoveButton({
  direction,
  name,
  disabled,
  onMove
}: {
  direction: 'up' | 'down'
  name: string
  disabled: boolean
  onMove: () => void
}) {
  const Icon = direction === 'up' ? ArrowUpIcon : ArrowDownIcon
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={`${direction === 'up' ? 'Naikkan' : 'Turunkan'} ${name}`}
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onMove()
      }}
      className="aria-disabled:opacity-35"
    >
      <Icon aria-hidden="true" />
    </Button>
  )
}

export function CategoryRow({
  item,
  isFirst,
  isLast,
  canManage,
  showOrderControls,
  onMove,
  onEdit,
  onDelete
}: {
  item: ProductCategory
  isFirst: boolean
  isLast: boolean
  canManage: boolean
  showOrderControls: boolean
  onMove: (offset: -1 | 1) => void
  onEdit: () => void
  onDelete: () => void
}) {
  const router = useRouter()
  const routes = useDashboardRoutes()
  const isMaterial = item.itemType === 'raw_material'
  const isDefault = item.name === getDefaultCategory(item.itemType)
  const noun = isMaterial ? 'bahan' : 'menu'
  const tipeParam = isMaterial ? 'bahan' : 'menu'
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-4 py-2.5 last:border-b-0">
      <div className="min-w-40 flex-1">
        <p className="font-medium break-words text-foreground">{item.name}</p>
        <p className="text-sm text-muted-foreground">
          {item.productCount} {noun}
          {isDefault && ' · kategori bawaan, tidak bisa diubah atau dihapus'}
        </p>
      </div>
      <div className="flex items-center gap-0.5">
        {canManage && showOrderControls && (
          <>
            <MoveButton
              direction="up"
              name={item.name}
              disabled={isFirst}
              onMove={() => onMove(-1)}
            />
            <MoveButton
              direction="down"
              name={item.name}
              disabled={isLast}
              onMove={() => onMove(1)}
            />
          </>
        )}
        <TableRowActions
          rowLabel={item.name}
          onEdit={canManage && !isDefault ? onEdit : undefined}
          onDelete={canManage && !isDefault ? onDelete : undefined}
          moreActions={[
            {
              label: isMaterial ? 'Lihat bahan' : 'Lihat menu',
              onSelect: () =>
                router.push(
                  `${routes.PRODUCTS}?tipe=${tipeParam}&category=${encodeURIComponent(item.name)}`
                )
            }
          ]}
        />
      </div>
    </li>
  )
}
