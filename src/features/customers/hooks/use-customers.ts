'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import {
  batchCustomers,
  createCustomer,
  deleteCustomer,
  fetchCustomers,
  updateCustomer
} from '../api/customers.api'
import type { CustomerSavePayload } from '../types'

export const customersQueryKeys = {
  all: ['customers'] as const,
  list: (params: Record<string, unknown>) => [...customersQueryKeys.all, 'list', params] as const
}

export function useCustomersQuery(params: {
  q?: string
  segmentTag?: string
  archived?: boolean
  cursor?: string
  limit?: number
}) {
  return useQuery({
    queryKey: customersQueryKeys.list(params),
    queryFn: ({ signal }) => fetchCustomers(params, signal),
    placeholderData: keepPreviousData,
    meta: { suppressGlobalErrorToast: true }
  })
}

export function useCustomerMutations() {
  const queryClient = useQueryClient()
  return {
    saveCustomer: useMutation({
      mutationFn: (vars: { id?: string; payload: CustomerSavePayload }) =>
        vars.id ? updateCustomer(vars.id, vars.payload) : createCustomer(vars.payload),
      onSuccess: async (_d, vars) => {
        toast.success(vars.id ? 'Data pelanggan diperbarui.' : 'Pelanggan baru ditambahkan.')
        await queryClient.invalidateQueries({ queryKey: customersQueryKeys.all })
      }
    }),
    removeCustomer: useMutation({
      mutationFn: deleteCustomer,
      onSuccess: async () => {
        toast.success('Pelanggan dipindahkan ke Tempat Sampah.')
        await queryClient.invalidateQueries({ queryKey: customersQueryKeys.all })
      }
    }),
    batchCustomers: useMutation({
      mutationFn: batchCustomers,
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: customersQueryKeys.all })
      }
    })
  }
}
