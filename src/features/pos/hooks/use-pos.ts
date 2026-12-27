'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { showApiErrorToast } from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import { isRefundConfirmationError } from '@/shared/api-error'
import { formatIdr } from '@/shared/format'
import {
  closePosShift,
  createPosQuickCustomer,
  fetchOpenPosShifts,
  fetchPosCategories,
  fetchPosConfig,
  fetchPosCustomers,
  fetchPosOptionGroups,
  fetchPosProducts,
  fetchPosPromos,
  fetchPosRecentTransactions,
  openPosShift,
  submitPosCheckout,
  voidPosTransaction
} from '../api/pos.api'

export const posQueryKeys = {
  all: ['pos'] as const,
  products: () => [...posQueryKeys.all, 'products'] as const,
  categories: () => [...posQueryKeys.all, 'categories'] as const,
  config: () => [...posQueryKeys.all, 'config'] as const,
  optionGroups: () => [...posQueryKeys.all, 'option-groups'] as const,
  promos: () => [...posQueryKeys.all, 'promos'] as const,
  customers: (q = '') => [...posQueryKeys.all, 'customers', q] as const,
  openShifts: () => [...posQueryKeys.all, 'open-shifts'] as const,
  recentTransactions: (q: string) => [...posQueryKeys.all, 'recent-tx', q] as const
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function usePosProductsQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.products(),
    queryFn: ({ signal }) => fetchPosProducts(signal),
    enabled,
    refetchInterval: 30_000,
    meta: SUPPRESS_TOAST
  })
}

export function usePosCategoriesQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.categories(),
    queryFn: ({ signal }) => fetchPosCategories(signal),
    staleTime: 5 * 60 * 1000,
    enabled
  })
}

export function usePosConfigQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.config(),
    queryFn: ({ signal }) => fetchPosConfig(signal),
    staleTime: 0,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function usePosOptionGroupsQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.optionGroups(),
    queryFn: ({ signal }) => fetchPosOptionGroups(signal),
    staleTime: 5 * 60 * 1000,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function usePosPromosQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.promos(),
    queryFn: ({ signal }) => fetchPosPromos(signal),
    enabled
  })
}

export function usePosCustomersQuery(enabled: boolean, q = '') {
  const normalized = q.trim()
  return useQuery({
    queryKey: posQueryKeys.customers(normalized),
    queryFn: ({ signal }) => fetchPosCustomers(normalized || undefined, signal),
    placeholderData: keepPreviousData,
    enabled
  })
}

export function useOpenPosShiftQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.openShifts(),
    queryFn: ({ signal }) => fetchOpenPosShifts(signal),
    enabled
  })
}

export function usePosRecentTransactionsQuery(q: string, enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.recentTransactions(q),
    queryFn: ({ signal }) => fetchPosRecentTransactions(q || undefined, signal),
    enabled,
    staleTime: 5_000
  })
}

export function usePosMutations() {
  const queryClient = useQueryClient()
  const invalidateKeys = (keys: readonly (readonly string[])[]) => {
    for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey })
  }
  return {
    openShift: useMutation({
      mutationFn: openPosShift,
      onSuccess: () => {
        toast.success('Shift kasir berhasil dibuka.')
        invalidateKeys([posQueryKeys.openShifts(), ['finance'], ['overview']])
      }
    }),
    closeShift: useMutation({
      mutationFn: (vars: { shiftId: string; actualCashIdr: number; notes?: string | null }) =>
        closePosShift(vars.shiftId, { actualCashIdr: vars.actualCashIdr, notes: vars.notes }),
      onSuccess: (closed) => {
        const variance = closed.varianceIdr ?? 0
        toast.success(
          variance === 0
            ? 'Shift ditutup. Uang kas sesuai.'
            : `Shift ditutup dengan selisih ${variance > 0 ? '+' : ''}${formatIdr(variance)}.`
        )
        invalidateKeys([posQueryKeys.openShifts(), ['finance'], ['overview']])
      }
    }),
    createQuickCustomer: useMutation({
      mutationFn: createPosQuickCustomer,
      onSuccess: (created) => {
        toast.success(`Pelanggan ${created.fullName} berhasil didaftarkan.`)
        invalidateKeys([[...posQueryKeys.all, 'customers'], ['customers']])
      }
    }),
    checkout: useMutation({
      mutationFn: submitPosCheckout,
      onSuccess: () => {
        invalidateKeys([
          posQueryKeys.products(),
          [...posQueryKeys.all, 'customers'],
          posQueryKeys.all,
          ['catalog'],
          ['customers'],
          ['finance'],
          ['kitchen'],
          ['overview']
        ])
      }
    }),
    voidTransaction: useMutation({
      mutationFn: (vars: { txId: string; reason: string; refundOutsideDrawer: boolean }) =>
        voidPosTransaction(vars.txId, vars.reason, vars.refundOutsideDrawer),
      meta: SUPPRESS_TOAST,
      onError: (error) => {
        if (!isRefundConfirmationError(error)) showApiErrorToast(error)
      },
      onSuccess: (tx) => {
        toast.success(`Transaksi ${tx.receiptNo} dibatalkan dan stok dikembalikan.`)
        invalidateKeys([posQueryKeys.all, ['catalog'], ['finance'], ['kitchen'], ['overview']])
      }
    })
  }
}
