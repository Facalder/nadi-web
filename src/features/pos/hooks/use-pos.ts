'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { formatIdr } from '@/shared/format'
import {
  closePosShift,
  fetchOpenPosShifts,
  fetchPosCustomers,
  fetchPosProducts,
  fetchPosPromos,
  openPosShift,
  submitPosCheckout
} from '../api/pos.api'

export const posQueryKeys = {
  all: ['pos'] as const,
  products: () => [...posQueryKeys.all, 'products'] as const,
  promos: () => [...posQueryKeys.all, 'promos'] as const,
  customers: () => [...posQueryKeys.all, 'customers'] as const,
  openShifts: () => [...posQueryKeys.all, 'open-shifts'] as const
}

export function usePosProductsQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.products(),
    queryFn: ({ signal }) => fetchPosProducts(signal),
    enabled
  })
}

export function usePosPromosQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.promos(),
    queryFn: ({ signal }) => fetchPosPromos(signal),
    enabled
  })
}

export function usePosCustomersQuery(enabled: boolean) {
  return useQuery({
    queryKey: posQueryKeys.customers(),
    queryFn: ({ signal }) => fetchPosCustomers(signal),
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

export function usePosMutations() {
  const queryClient = useQueryClient()
  return {
    openShift: useMutation({
      mutationFn: openPosShift,
      onSuccess: async () => {
        toast.success('Shift kasir berhasil dibuka.')
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: posQueryKeys.openShifts() }),
          queryClient.invalidateQueries({ queryKey: ['finance'] }),
          queryClient.invalidateQueries({ queryKey: ['overview'] })
        ])
      }
    }),
    closeShift: useMutation({
      mutationFn: (vars: { shiftId: string; actualCashIdr: number; notes?: string | null }) =>
        closePosShift(vars.shiftId, { actualCashIdr: vars.actualCashIdr, notes: vars.notes }),
      onSuccess: async (closed) => {
        const variance = closed.varianceIdr ?? 0
        toast.success(
          variance === 0
            ? 'Shift ditutup. Uang kas sesuai.'
            : `Shift ditutup dengan selisih ${variance > 0 ? '+' : ''}${formatIdr(variance)}.`
        )
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: posQueryKeys.openShifts() }),
          queryClient.invalidateQueries({ queryKey: ['finance'] }),
          queryClient.invalidateQueries({ queryKey: ['overview'] })
        ])
      }
    }),
    checkout: useMutation({
      mutationFn: submitPosCheckout,
      onSuccess: async (tx) => {
        toast.success(`Transaksi ${tx.receiptNo} selesai dicatat.`)
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: posQueryKeys.products() }),
          queryClient.invalidateQueries({ queryKey: ['catalog'] }),
          queryClient.invalidateQueries({ queryKey: ['finance'] }),
          queryClient.invalidateQueries({ queryKey: ['overview'] })
        ])
      }
    })
  }
}
