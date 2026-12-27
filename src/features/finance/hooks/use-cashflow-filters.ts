'use client'

import { useUrlParams } from '@/lib/use-url-params'
import { CASHFLOW_SUMMARY_PERIODS, type CashflowSummaryPeriod } from '@/shared/enums'
import { cashflowBreakdownQuerySchema } from '@/shared/insight-filters'
import type { CashflowBreakdownParams, CashflowRangeParams } from '../types'

export function useCashflowFilters() {
  const [params, setParams] = useUrlParams()
  const parsed = cashflowBreakdownQuerySchema.safeParse({
    from: params.get('dari') ?? undefined,
    to: params.get('sampai') ?? undefined,
    category: params.get('kategori') ?? undefined,
    paymentMethod: params.get('bayar') ?? undefined
  })
  const valid = parsed.success ? parsed.data : null
  const custom = valid?.from && valid.to ? { from: valid.from, to: valid.to } : null
  const period: CashflowSummaryPeriod =
    CASHFLOW_SUMMARY_PERIODS.find((value) => value === params.get('periode')) ?? '30d'
  const range: CashflowRangeParams = custom ?? { period }
  const query: CashflowBreakdownParams = {
    ...range,
    category: valid?.category,
    paymentMethod: valid?.paymentMethod
  }

  return {
    range,
    query,
    custom,
    period: custom ? null : period,
    setPeriod: (value: string) =>
      setParams({
        periode: value === '30d' ? null : value,
        dari: null,
        sampai: null,
        ...(value === 'today' ? { kategori: null, bayar: null } : {})
      }),
    setRange: (next: { from: string; to: string }) =>
      setParams({ dari: next.from, sampai: next.to, periode: null }),
    setCategory: (category: string | null) => setParams({ kategori: category, bayar: null }),
    setPaymentMethod: (method: string | null) => setParams({ bayar: method, kategori: null }),
    clear: () => setParams({ periode: null, dari: null, sampai: null, kategori: null, bayar: null })
  }
}

export type CashflowFilterState = ReturnType<typeof useCashflowFilters>
