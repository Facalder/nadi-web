'use client'

import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { fetchRawMaterials, fetchStockMovements } from '../api/stock.api'
import { catalogQueryKeys } from './use-catalog'

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useRawMaterialsQuery() {
  return useQuery({
    queryKey: [...catalogQueryKeys.all, 'raw-materials'],
    queryFn: ({ signal }) => fetchRawMaterials(signal),
    meta: SUPPRESS_TOAST
  })
}

export function useStockMovementsQuery(productId: string) {
  return useInfiniteQuery({
    queryKey: [...catalogQueryKeys.all, 'stock-movements', productId],
    queryFn: ({ pageParam, signal }) => fetchStockMovements(productId, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    meta: SUPPRESS_TOAST
  })
}
