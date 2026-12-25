'use client'

import { ConfirmActionDialog } from '@/components/layout/state-views'
import type { useCatalogMutations } from '../hooks/use-catalog'
import type { ProductItem } from '../types'
import { ProductFormSheet } from './product-form-sheet'
import { StockAdjustSheet } from './stock-adjust-sheet'

export function ProductDialogs(props: {
  formOpen: boolean
  setFormOpen: (open: boolean) => void
  editing: ProductItem | null
  adjusting: ProductItem | null
  setAdjusting: (item: ProductItem | null) => void
  deleting: ProductItem | null
  setDeleting: (item: ProductItem | null) => void
  mutations: ReturnType<typeof useCatalogMutations>
}) {
  const { editing, adjusting, deleting, mutations } = props
  return (
    <>
      <ProductFormSheet
        open={props.formOpen}
        onOpenChange={props.setFormOpen}
        editing={editing}
        pending={mutations.saveProduct.isPending}
        onSave={async (payload) => {
          await mutations.saveProduct.mutateAsync({ id: editing?.id, payload })
        }}
      />
      <StockAdjustSheet
        product={adjusting}
        onOpenChange={(o) => !o && props.setAdjusting(null)}
        pending={mutations.adjustStock.isPending}
        onAdjust={async (id, qtyDelta, reason) => {
          await mutations.adjustStock.mutateAsync({ id, qtyDelta, reason })
        }}
      />
      <ConfirmActionDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && props.setDeleting(null)}
        title="Pindahkan barang ke Sampah?"
        description={deleting ? `${deleting.name} dapat dikembalikan selama 30 hari.` : ''}
        confirmLabel="Pindahkan ke Sampah"
        destructive
        pending={mutations.removeProduct.isPending}
        onConfirm={() => {
          if (!deleting) return
          mutations.removeProduct.mutate(deleting.id, { onSuccess: () => props.setDeleting(null) })
        }}
      />
    </>
  )
}
