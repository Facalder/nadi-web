import { describe, expect, it } from 'vitest'
import { selectCurrentInsights } from '@/features/overview/hooks/select-current-insights'

const insights = [
  { id: 'a', runId: 'baru', healthStatus: 'healthy' as const },
  { id: 'b', runId: 'baru', healthStatus: 'attention' as const },
  { id: 'c', runId: 'lama', healthStatus: 'attention' as const }
]

describe('catatan kondisi di Hari Ini', () => {
  it('hanya memakai hasil pemeriksaan terakhir', () => {
    expect(selectCurrentInsights(insights, false).map((item) => item.id)).toEqual(['a', 'b'])
  })

  it('menyembunyikan catatan aman saat ada stok menipis', () => {
    expect(selectCurrentInsights(insights, true).map((item) => item.id)).toEqual(['b'])
  })

  it('tetap kosong saat tidak ada catatan', () => {
    expect(selectCurrentInsights([], true)).toEqual([])
  })
})
