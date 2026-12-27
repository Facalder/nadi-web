'use client'

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { showApiErrorToast } from '@/lib/api-feedback'
import { toast } from '@/lib/toast'
import { isRefundConfirmationError } from '@/shared/api-error'
import { formatIdr } from '@/shared/format'
import {
  batchCashflow,
  closeShift,
  createCashflow,
  deleteCashflow,
  fetchCashflow,
  fetchCashflowBreakdown,
  fetchCashflowSummary,
  fetchShifts,
  fetchTransactions,
  openShift,
  voidTransaction
} from '../api/finance.api'
import type { CashflowBreakdownParams, CashflowRangeParams } from '../types'

export const financeQueryKeys = {
  all: ['finance'] as const,
  cashflow: (params: Record<string, unknown>) =>
    [...financeQueryKeys.all, 'cashflow', params] as const,
  cashflowSummary: (params: CashflowRangeParams) =>
    [...financeQueryKeys.all, 'cashflow-summary', params] as const,
  cashflowBreakdown: (params: CashflowBreakdownParams) =>
    [...financeQueryKeys.all, 'cashflow-breakdown', params] as const,
  shifts: (params: Record<string, unknown>) => [...financeQueryKeys.all, 'shifts', params] as const,
  transactions: (params: Record<string, unknown>) =>
    [...financeQueryKeys.all, 'transactions', params] as const
}

const SUPPRESS_TOAST = { suppressGlobalErrorToast: true } as const

export function useCashflowSummaryQuery(params: CashflowRangeParams) {
  return useQuery({
    queryKey: financeQueryKeys.cashflowSummary(params),
    queryFn: ({ signal }) => fetchCashflowSummary(params, signal),
    placeholderData: keepPreviousData,
    meta: SUPPRESS_TOAST
  })
}

export function useCashflowBreakdownQuery(params: CashflowBreakdownParams) {
  return useQuery({
    queryKey: financeQueryKeys.cashflowBreakdown(params),
    queryFn: ({ signal }) => fetchCashflowBreakdown(params, signal),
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
  const invalidate = (keys: readonly (readonly string[])[]) => {
    for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey })
  }
  return {
    addCashflow: useMutation({
      mutationFn: createCashflow,
      onSuccess: () => {
        toast.success('Catatan uang berhasil disimpan.')
        invalidate([financeQueryKeys.all])
      }
    }),
    removeCashflow: useMutation({
      mutationFn: deleteCashflow,
      onSuccess: () => {
        toast.success('Catatan uang dipindahkan ke Tempat Sampah.')
        invalidate([financeQueryKeys.all])
      }
    }),
    batchCashflow: useMutation({
      mutationFn: batchCashflow,
      onSuccess: () => invalidate([financeQueryKeys.all])
    }),
    voidTx: useMutation({
      mutationFn: (vars: { txId: string; reason: string; refundOutsideDrawer: boolean }) =>
        voidTransaction(vars.txId, vars.reason, vars.refundOutsideDrawer),
      meta: SUPPRESS_TOAST,
      onError: (error) => {
        if (!isRefundConfirmationError(error)) showApiErrorToast(error)
      },
      onSuccess: () => {
        toast.success('Transaksi dibatalkan dan stok dikembalikan.')
        invalidate([financeQueryKeys.all, ['kitchen'], ['pos'], ['overview']])
      }
    }),
    openShift: useMutation({
      mutationFn: openShift,
      onSuccess: () => {
        toast.success('Shift kasir berhasil dibuka.')
        invalidate([financeQueryKeys.all, ['pos'], ['overview']])
      }
    }),
    closeShift: useMutation({
      mutationFn: (vars: { shiftId: string; actualCashIdr: number; notes?: string | null }) =>
        closeShift(vars.shiftId, { actualCashIdr: vars.actualCashIdr, notes: vars.notes }),
      onSuccess: (closed) => {
        const variance = closed.varianceIdr ?? 0
        toast.success(
          variance === 0
            ? 'Shift ditutup. Uang kas sesuai.'
            : `Shift ditutup dengan selisih ${variance > 0 ? '+' : ''}${formatIdr(variance)}.`
        )
        invalidate([financeQueryKeys.all, ['pos'], ['overview']])
      }
    })
  }
}
