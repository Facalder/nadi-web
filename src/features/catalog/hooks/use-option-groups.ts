'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import type { OptionGroupInput } from '@/shared/menu-options'
import {
  createOptionGroup,
  deleteOptionGroup,
  fetchOptionGroups,
  updateOptionGroup
} from '../api/option-group.api'
import { catalogQueryKeys, invalidateCatalog } from './use-catalog'

export function useOptionGroupsQuery() {
  return useQuery({
    queryKey: [...catalogQueryKeys.all, 'option-groups'],
    queryFn: ({ signal }) => fetchOptionGroups(signal),
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useOptionGroupMutations() {
  const queryClient = useQueryClient()
  return {
    save: useMutation({
      mutationFn: (vars: { id?: string; payload: OptionGroupInput }) =>
        vars.id ? updateOptionGroup(vars.id, vars.payload) : createOptionGroup(vars.payload),
      onSuccess: async (_d, vars) => {
        toast.success(vars.id ? 'Pilihan menu diperbarui.' : 'Pilihan menu ditambahkan.')
        await invalidateCatalog(queryClient)
      }
    }),
    remove: useMutation({
      mutationFn: deleteOptionGroup,
      onSuccess: async () => {
        toast.success('Pilihan menu dipindahkan ke Tempat Sampah.')
        await invalidateCatalog(queryClient)
      }
    })
  }
}
