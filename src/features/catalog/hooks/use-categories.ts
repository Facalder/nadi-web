'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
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

export function useCategoriesQuery() {
  return useQuery({
    queryKey: CATEGORIES_KEY,
    queryFn: ({ signal }) => fetchCategories(signal),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCategoryMutations() {
  const queryClient = useQueryClient()
  return {
    save: useMutation({
      mutationFn: (vars: { id?: string; name: string }) =>
        vars.id
          ? renameCategory(vars.id, { name: vars.name })
          : createCategory({ name: vars.name }),
      onSuccess: async (_d, vars) => {
        toast.success(vars.id ? 'Nama kategori diperbarui.' : 'Kategori baru ditambahkan.')
        await invalidateCatalog(queryClient)
      }
    }),
    reorder: useMutation({
      mutationKey: REORDER_KEY,
      scope: { id: 'category-order' },
      mutationFn: (ordered: readonly ProductCategory[]) =>
        reorderCategories(ordered.map((item) => item.id)),
      onMutate: async (ordered) => {
        await queryClient.cancelQueries({ queryKey: CATEGORIES_KEY })
        queryClient.setQueryData(CATEGORIES_KEY, [...ordered])
      },
      onSettled: async () => {
        if (queryClient.isMutating({ mutationKey: REORDER_KEY }) > 1) return
        await invalidateCatalog(queryClient)
      }
    }),
    remove: useMutation({
      mutationFn: deleteCategory,
      onSuccess: async (result) => {
        toast.success(
          result.movedProductCount > 0
            ? `Kategori dihapus. ${result.movedProductCount} menu pindah ke Umum.`
            : 'Kategori dipindahkan ke Tempat Sampah.'
        )
        await invalidateCatalog(queryClient)
      }
    })
  }
}
