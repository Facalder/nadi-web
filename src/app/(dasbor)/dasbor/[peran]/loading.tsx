'use client'

import { usePathname } from 'next/navigation'
import { DataLoadingState, type LoadingVariant } from '@/components/layout/data-loading-state'

const SEGMENT_VARIANTS: Record<string, LoadingVariant> = {
  dapur: 'board',
  kasir: 'cards',
  pelanggan: 'table',
  produk: 'table',
  keuangan: 'table'
}

export default function DashboardLoading() {
  const segment = usePathname().split('/')[3] ?? ''
  return (
    <div className="p-4 sm:p-5">
      <DataLoadingState rows={6} variant={SEGMENT_VARIANTS[segment] ?? 'rows'} />
    </div>
  )
}
