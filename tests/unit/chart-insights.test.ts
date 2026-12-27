import { describe, expect, it } from 'vitest'
import { addDaysToDateKey } from '@/shared/calendar-dates'
import {
  axisScale,
  bucketRows,
  busiestHoursSentence,
  flowSentence,
  granularityFor,
  hourSeries,
  shareSentence,
  trendSentence
} from '@/shared/chart-insights'

const days = (length: number) =>
  Array.from({ length }, (_, index) => ({
    date: addDaysToDateKey('2026-09-01', index),
    revenueIdr: 1000
  }))

describe('grafik: pengelompokan dan satuan', () => {
  it('memilih hari, minggu, atau bulan tanpa kehilangan jumlah', () => {
    expect([31, 32, 92, 93].map(granularityFor)).toEqual(['day', 'week', 'week', 'month'])
    for (const length of [7, 60, 200]) {
      const buckets = bucketRows(days(length), granularityFor(length), ['revenueIdr'])
      expect(buckets.reduce((sum, bucket) => sum + bucket.revenueIdr, 0)).toBe(length * 1000)
      expect(buckets.length).toBeLessThanOrEqual(31)
    }
    const week = bucketRows(days(40), 'week', ['revenueIdr'])[0]
    expect(week).toMatchObject({ date: '2026-09-01', end: '2026-09-07', label: '1 Sep' })
  })

  it('memilih satuan sumbu dari ribu sampai miliar', () => {
    expect(axisScale(800, 'rupiah')).toEqual({ divisor: 1, unit: 'rupiah' })
    expect(axisScale(850_000, 'rupiah')).toEqual({ divisor: 1000, unit: 'ribu rupiah' })
    expect(axisScale(12_000_000, 'rupiah')).toEqual({ divisor: 1_000_000, unit: 'juta rupiah' })
    expect(axisScale(2_000_000_000, 'rupiah').unit).toBe('miliar rupiah')
    expect(axisScale(850_000, 'porsi')).toEqual({ divisor: 1, unit: 'porsi' })
  })
})

describe('grafik: kalimat insight', () => {
  it('menyebut naik, turun, setara, atau diam bila datanya kurang', () => {
    const base = { previous: 100_000, includesToday: false }
    expect(trendSentence({ ...base, current: 112_000 })).toBe('Naik 12% dari periode sebelumnya')
    expect(trendSentence({ ...base, current: 80_000 })).toBe('Turun 20% dari periode sebelumnya')
    expect(trendSentence({ ...base, current: 101_000 })).toBe('Setara dengan periode sebelumnya')
    expect(trendSentence({ ...base, current: 112_000, includesToday: true })).toBe(
      'Naik 12% dari periode sebelumnya, tanpa menghitung hari ini'
    )
    expect(trendSentence({ ...base, current: 0 })).toBeNull()
    expect(trendSentence({ current: 5000, previous: 0, includesToday: false })).toBeNull()
  })

  it('hanya menyebut jam ramai bila transaksi dan harinya cukup', () => {
    const cells = [
      { weekday: 1, hour: 12, transactions: 12 },
      { weekday: 6, hour: 13, transactions: 9 },
      { weekday: 1, hour: 17, transactions: 8 }
    ]
    const activeDays = [0, 2, 0, 0, 0, 0, 1]
    const all = hourSeries(cells, activeDays, 'all')
    expect(busiestHoursSentence(all)).toBe('Paling ramai pukul 12.00 sampai 14.00')
    expect(hourSeries(cells, activeDays, 'weekend')).toEqual({
      days: 1,
      hours: [{ hour: 13, transactions: 9 }]
    })
    expect(busiestHoursSentence(hourSeries(cells, activeDays, 'weekend'))).toBeNull()
    expect(busiestHoursSentence({ days: 2, hours: all.hours })).toBeNull()
  })

  it('menghitung hari minus dan bagian terbesar', () => {
    const flow = [
      { inflowIdr: 10, outflowIdr: 30 },
      { inflowIdr: 0, outflowIdr: 0 },
      { inflowIdr: 50, outflowIdr: 5 }
    ]
    expect(flowSentence(flow, 'day')).toBe('Uang keluar lebih besar dari yang masuk pada 1 hari')
    expect(flowSentence(flow.slice(2), 'month')).toBe(
      'Tidak ada bulan dengan uang keluar lebih besar dari yang masuk'
    )
    expect(flowSentence([flow[1]], 'day')).toBeNull()
    const parts = [
      { label: 'Gaji', value: 38 },
      { label: 'Bahan Baku', value: 62 }
    ]
    expect(shareSentence(parts, 'dari pengeluaran')).toBe('Bahan Baku: 62% dari pengeluaran')
    expect(shareSentence(parts.slice(1), 'dari pengeluaran')).toBeNull()
  })
})
