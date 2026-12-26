'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/lib/toast'
import type { CashflowSummaryPeriod } from '@/shared/enums'
import { formatIdr } from '@/shared/format'
import {
  batchCashflow,
  closeShift,
  createCashflow,
  deleteCashflow,
  fetchCashflow,
  fetchCashflowSummary,
  fetchShifts,
  fetchTransactions,
  openShift,
  voidTransaction
} from '../api/finance.api'

export const financeQueryKeys = {
  all: ['finance'] as const,
  cashflow: (params: Record<string, unknown>) =>
    [...financeQueryKeys.all, 'cashflow', params] as const,
  cashflowSummary: (period: CashflowSummaryPeriod) =>
    [...financeQueryKeys.all, 'cashflow-summary', period] as const,
  shifts: (params: Record<string, unknown>) => [...financeQueryKeys.all, 'shifts', params] as const,
  transactions: (params: Record<string, unknown>) =>
    [...financeQueryKeys.all, 'transactions', params] as const
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useCashflowSummaryQuery(period: CashflowSummaryPeriod) {
  return useQuery({
    queryKey: financeQueryKeys.cashflowSummary(period),
    queryFn: ({ signal }) => fetchCashflowSummary(period, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useCashflowQuery(params: { entryType?: string; cursor?: string; limit?: number }) {
  return useQuery({
    queryKey: financeQueryKeys.cashflow(params),
    queryFn: ({ signal }) => fetchCashflow(params, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useShiftsQuery(
  params: { status?: string; cursor?: string; limit?: number },
  enabled = true
) {
  return useQuery({
    queryKey: financeQueryKeys.shifts(params),
    queryFn: ({ signal }) => fetchShifts(params, signal),
    placeholderData: keepPreviousData,
    enabled,
    meta: SUPPRESS_TOAST
  })
}

export function useTransactionsQuery(
  params: {
    q?: string
    status?: string
    cursor?: string
    limit?: number
  },
  enabled = true
) {
  return useQuery({
    queryKey: financeQueryKeys.transactions(params),
    queryFn: ({ signal }) => fetchTransactions(params, signal),
    placeholderData: keepPreviousData,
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
    batchCashflow: useMutation({
      mutationFn: batchCashflow,
      onSuccess: async () => {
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
          queryClient.invalidateQueries({ queryKey: ['kitchen'] }),
          queryClient.invalidateQueries({ queryKey: ['pos'] }),
          queryClient.invalidateQueries({ queryKey: ['overview'] })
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
