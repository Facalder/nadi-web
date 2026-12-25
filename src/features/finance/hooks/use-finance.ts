'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  closeShift,
  createCashflow,
  deleteCashflow,
  fetchCashflow,
  fetchKitchenProducts,
  fetchKitchenQueue,
  fetchRecentKitchenOrders,
  fetchShifts,
  fetchTransactions,
  openShift,
  updateKitchenStatus,
  voidTransaction
} from '../api/finance.api'
import { formatIdr } from '@/shared/format'

export const financeQueryKeys = {
  all: ['finance'] as const,
  cashflow: (params: Record<string, unknown>) =>
    [...financeQueryKeys.all, 'cashflow', params] as const,
  shifts: (params: Record<string, unknown>) => [...financeQueryKeys.all, 'shifts', params] as const,
  transactions: (params: Record<string, unknown>) =>
    [...financeQueryKeys.all, 'transactions', params] as const,
  kitchen: () => [...financeQueryKeys.all, 'kitchen'] as const,
  kitchenRecent: () => [...financeQueryKeys.all, 'kitchen-recent'] as const,
  kitchenProducts: () => [...financeQueryKeys.all, 'kitchen-products'] as const
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useCashflowQuery(params: { entryType?: string; cursor?: string; limit?: number }) {
  return useQuery({
    queryKey: financeQueryKeys.cashflow(params),
    queryFn: ({ signal }) => fetchCashflow(params, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useShiftsQuery(params: { status?: string; cursor?: string; limit?: number }) {
  return useQuery({
    queryKey: financeQueryKeys.shifts(params),
    queryFn: ({ signal }) => fetchShifts(params, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useTransactionsQuery(params: {
  q?: string
  status?: string
  cursor?: string
  limit?: number
}) {
  return useQuery({
    queryKey: financeQueryKeys.transactions(params),
    queryFn: ({ signal }) => fetchTransactions(params, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useKitchenQueueQuery(enabled = true) {
  return useQuery({
    queryKey: financeQueryKeys.kitchen(),
    queryFn: ({ signal }) => fetchKitchenQueue(signal),
    refetchInterval: enabled ? 15000 : false,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useRecentKitchenQuery(enabled = true) {
  return useQuery({
    queryKey: financeQueryKeys.kitchenRecent(),
    queryFn: ({ signal }) => fetchRecentKitchenOrders(signal),
    refetchInterval: enabled ? 30000 : false,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useKitchenProductsQuery(enabled = true) {
  return useQuery({
    queryKey: financeQueryKeys.kitchenProducts(),
    queryFn: ({ signal }) => fetchKitchenProducts(signal),
    staleTime: 60000,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useFinanceMutations() {
  const queryClient = useQueryClient()
  return {
    addCashflow: useMutation({
      mutationFn: createCashflow,
      onSuccess: async () => {
        toast.success('Catatan uang berhasil disimpan.')
        await queryClient.invalidateQueries({ queryKey: financeQueryKeys.all })
      }
    }),
    removeCashflow: useMutation({
      mutationFn: deleteCashflow,
      onSuccess: async () => {
        toast.success('Catatan uang dipindahkan ke Tempat Sampah.')
        await queryClient.invalidateQueries({ queryKey: financeQueryKeys.all })
      }
    }),
    voidTx: useMutation({
      mutationFn: (vars: { txId: string; reason: string }) =>
        voidTransaction(vars.txId, vars.reason),
      onSuccess: async () => {
        toast.success('Transaksi dibatalkan dan stok dikembalikan.')
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: financeQueryKeys.all }),
          queryClient.invalidateQueries({ queryKey: ['overview'] })
        ])
      }
    }),
    advanceKitchen: useMutation({
      mutationFn: (vars: { txId: string; status: 'preparing' | 'ready' | 'completed' }) =>
        updateKitchenStatus(vars.txId, vars.status),
      onSuccess: async (_, vars) => {
        const msg =
          vars.status === 'preparing'
            ? 'Pesanan mulai dibuat.'
            : vars.status === 'ready'
              ? 'Pesanan siap diambil.'
              : 'Pesanan selesai diserahkan.'
        toast.success(msg)
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: financeQueryKeys.kitchen() }),
          queryClient.invalidateQueries({ queryKey: financeQueryKeys.kitchenRecent() })
        ])
      }
    }),
    openShift: useMutation({
      mutationFn: openShift,
      onSuccess: async () => {
        toast.success('Shift kasir berhasil dibuka.')
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: financeQueryKeys.all }),
          queryClient.invalidateQueries({ queryKey: ['pos'] }),
          queryClient.invalidateQueries({ queryKey: ['overview'] })
        ])
      }
    }),
    closeShift: useMutation({
      mutationFn: (vars: { shiftId: string; actualCashIdr: number; notes?: string | null }) =>
        closeShift(vars.shiftId, { actualCashIdr: vars.actualCashIdr, notes: vars.notes }),
      onSuccess: async (closed) => {
        const variance = closed.varianceIdr ?? 0
        toast.success(
          variance === 0
            ? 'Shift ditutup. Uang kas sesuai.'
            : `Shift ditutup dengan selisih ${variance > 0 ? '+' : ''}${formatIdr(variance)}.`
        )
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: financeQueryKeys.all }),
          queryClient.invalidateQueries({ queryKey: ['pos'] }),
          queryClient.invalidateQueries({ queryKey: ['overview'] })
        ])
      }
    })
  }
}
