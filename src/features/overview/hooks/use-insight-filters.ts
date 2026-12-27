'use client'

import { useUrlParams } from '@/lib/use-url-params'
import { INSIGHT_PRESET_DAYS, salesInsightQuerySchema } from '@/shared/insight-filters'
import type { SalesInsightParams } from '../types'

export function useInsightFilters() {
  const [params, setParams] = useUrlParams()
  const parsed = salesInsightQuerySchema.safeParse({
    from: params.get('dari') ?? undefined,
    to: params.get('sampai') ?? undefined,
    category: params.get('kategori') ?? undefined,
    productId: params.get('menu') ?? undefined
  })
  const valid = parsed.success ? parsed.data : {}
  const custom = valid.from && valid.to ? { from: valid.from, to: valid.to } : null
  const preset = custom
    ? null
    : (INSIGHT_PRESET_DAYS.find((days) => String(days) === params.get('rentang')) ?? 7)
  const query: SalesInsightParams = {
    ...(custom ?? { days: preset ?? 7 }),
    category: valid.category,
    productId: valid.productId
  }

  return {
    query,
    custom,
    preset,
    setPreset: (days: string) =>
      setParams({ rentang: days === '7' ? null : days, dari: null, sampai: null }),
    setRange: (range: { from: string; to: string }) =>
      setParams({ dari: range.from, sampai: range.to, rentang: null }),
    setCategory: (category: string | null) => setParams({ kategori: category }),
    setMenu: (productId: string | null) => setParams({ menu: productId }),
    clear: () => setParams({ rentang: null, dari: null, sampai: null, kategori: null, menu: null })
  }
}

export type InsightFilterState = ReturnType<typeof useInsightFilters>
