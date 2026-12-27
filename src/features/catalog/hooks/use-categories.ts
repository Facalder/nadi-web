'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import type { ProductItemType } from '@/shared/enums'
import {
  createCategory,
  deleteCategory,
  fetchCategories,
  renameCategory,
  reorderCategories
} from '../api/category.api'
import type { ProductCategory } from '../types'
import { catalogQueryKeys, invalidateCatalog } from './use-catalog'

const CATEGORIES_KEY = [...catalogQueryKeys.all, 'categories'] as const
const REORDER_KEY = [...CATEGORIES_KEY, 'reorder'] as const

export function useCategoriesQuery(itemType?: ProductItemType) {
  return useQuery({
    queryKey: [...CATEGORIES_KEY, itemType ?? 'all'] as const,
    queryFn: ({ signal }) => fetchCategories(itemType, signal),
    staleTime: 5 * 60_000,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCategoryMutations() {
  const queryClient = useQueryClient()
  return {
    save: useMutation({
      mutationFn: (vars: { id?: string; name: string; itemType?: ProductItemType }) =>
        vars.id
          ? renameCategory(vars.id, { name: vars.name })
          : createCategory({ name: vars.name, itemType: vars.itemType }),
      onSuccess: (_d, vars) => {
        toast.success(vars.id ? 'Nama kategori diperbarui.' : 'Kategori baru ditambahkan.')
        invalidateCatalog(queryClient)
      }
    }),
    reorder: useMutation({
      mutationKey: REORDER_KEY,
      scope: { id: 'category-order' },
      mutationFn: (vars: { ordered: readonly ProductCategory[]; itemType: ProductItemType }) =>
        reorderCategories(
          vars.ordered.map((item) => item.id),
          vars.itemType
        ),
      onMutate: async (vars) => {
        const key = [...CATEGORIES_KEY, vars.itemType] as const
        await queryClient.cancelQueries({ queryKey: key })
        queryClient.setQueryData(key, [...vars.ordered])
      },
      onSettled: () => {
        if (queryClient.isMutating({ mutationKey: REORDER_KEY }) > 1) return
        invalidateCatalog(queryClient)
      }
    }),
    remove: useMutation({
      mutationFn: deleteCategory,
      onSuccess: (result) => {
        const target = result.fallbackCategory ?? 'Umum'
        const noun = target === 'Bahan Baku' ? 'bahan' : 'menu'
        toast.success(
          result.movedProductCount > 0
            ? `Kategori dihapus. ${result.movedProductCount} ${noun} pindah ke ${target}.`
            : 'Kategori dipindahkan ke Tempat Sampah.'
        )
        invalidateCatalog(queryClient)
      }
    })
  }
}
