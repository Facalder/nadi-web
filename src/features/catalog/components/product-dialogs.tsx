'use client'

import { ConfirmActionDialog } from '@/components/layout/state-views'
import { getPublicEnv } from '@/shared/env'
import type { ProductItemType } from '@/shared/enums'
import type { useCatalogMutations } from '../hooks/use-catalog'
import type { ProductItem } from '../types'
import { ProductFormSheet } from './product-form-sheet'
import { StockAdjustSheet } from './stock-adjust-sheet'
import { StockHistorySheet } from './stock-history-sheet'

export type ProductRowAction = { kind: 'adjust' | 'history' | 'delete'; item: ProductItem }

export function ProductDialogs(props: {
  formOpen: boolean
  setFormOpen: (open: boolean) => void
  editing: ProductItem | null
  defaultItemType: ProductItemType
  action: ProductRowAction | null
  onActionClose: () => void
  mutations: ReturnType<typeof useCatalogMutations>
}) {
  const { editing, action, onActionClose, mutations } = props
  const deleting = action?.kind === 'delete' ? action.item : null
  return (
    <>
      <ProductFormSheet
        open={props.formOpen}
        onOpenChange={props.setFormOpen}
        editing={editing}
        defaultItemType={props.defaultItemType}
        pending={mutations.saveProduct.isPending}
        onSave={async (payload) => {
          await mutations.saveProduct.mutateAsync({ id: editing?.id, payload })
        }}
      />
      <StockAdjustSheet
        product={action?.kind === 'adjust' ? action.item : null}
        onOpenChange={(o) => !o && onActionClose()}
        pending={mutations.adjustStock.isPending}
        onAdjust={async (id, qtyDelta, reason) => {
          await mutations.adjustStock.mutateAsync({ id, qtyDelta, reason })
        }}
      />
      <StockHistorySheet
        product={action?.kind === 'history' ? action.item : null}
        onOpenChange={(o) => !o && onActionClose()}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && onActionClose()}
        title="Pindahkan ke Sampah?"
        description={
          deleting
            ? `${deleting.name} dapat dikembalikan selama ${getPublicEnv().NEXT_PUBLIC_TRASH_RETENTION_DAYS} hari.`
            : ''
        }
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removeProduct.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removeProduct.mutate(deleting.id, { onSuccess: onActionClose })
        }}
      />
    </>
  )
}
