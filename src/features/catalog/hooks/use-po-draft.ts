'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState } from 'react'
import type { ProductItem, SupplierItem } from '../types'

export type PoPrefill = {
  productId: string
  supplierId: string
  qtyOrdered: number
  unitCostIdr: number
}

export function usePoDraft(
  products: readonly ProductItem[],
  suppliers: readonly SupplierItem[]
): { open: boolean; onOpenChange: (open: boolean) => void; prefill: PoPrefill | undefined } {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const requestedId = params.get('barang')
  const [open, setOpen] = useState(Boolean(requestedId))
  const product = products.find((item) => item.id === requestedId)
  const qty = Number(params.get('jumlah'))
  const prefill = product && {
    productId: product.id,
    supplierId: suppliers.find((item) => item.id === params.get('pemasok'))?.id ?? '',
    qtyOrdered: Number.isInteger(qty) && qty > 0 ? qty : 10,
    unitCostIdr: product.costPriceIdr ?? 0
  }

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (!next && requestedId) router.replace(pathname, { scroll: false })
  }

  return { open, onOpenChange, prefill }
}
