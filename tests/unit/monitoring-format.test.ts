import { describe, expect, it } from 'vitest'
import {
  aiResponsesInsight,
  compareWithBefore,
  computeQuietMaintenanceWindow,
  describeEmailStatus,
  featureAdoptionInsight,
  formatAgo,
  formatDuration,
  formatQuietWindowHint,
  journeyInsight,
  journeySteps,
  peakTrendDay,
  sharePercent,
  sumTrend
} from '@/shared/monitoring-format'
import type { IncidentDto, PlatformTrendDay } from '@/shared/monitoring-schemas'

const NOW = Date.parse('2026-12-28T10:00:00.000Z')
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString()

const incident = (patch: Partial<IncidentDto>): IncidentDto => ({
  id: '123e4567-e89b-12d3-a456-426614174000',
  kind: 'store_high_void',
  scope: 'store',
  severity: 'warning',
  status: 'open',
  title: 'Transaksi batal tinggi',
  summary: '',
  cause: '',
  action: '',
  analysisSource: 'rule',
  workspaceId: null,
  workspaceName: null,
  detectionCount: 1,
  openedAt: minutesAgo(5),
  lastDetectedAt: minutesAgo(5),
  acknowledgedAt: null,
  acknowledgedByName: null,
  acknowledgedNote: null,
  resolvedAt: null,
  seen: false,
  emailedAt: null,
  ...patch
})

const day = (date: string, errors: number): PlatformTrendDay => ({
  date,
  storesSelling: 0,
  newStores: 0,
  aiCompleted: 0,
  aiFailed: 0,
  tokens: 0,
  errors
})

describe('monitoring text helpers', () => {
  it('describes elapsed time in Indonesian and never in the future', () => {
    expect(formatAgo(minutesAgo(0), NOW)).toBe('baru saja')
    expect(formatAgo(minutesAgo(-10), NOW)).toBe('baru saja')
    expect(formatAgo(minutesAgo(5), NOW)).toBe('5 menit yang lalu')
    expect(formatAgo(minutesAgo(125), NOW)).toBe('2 jam yang lalu')
    expect(formatAgo(minutesAgo(3 * 24 * 60), NOW)).toBe('3 hari yang lalu')
  })

  it('formats durations and comparisons without inventing percentages', () => {
    expect(formatDuration(420)).toBe('420 md')
    expect(formatDuration(1540)).toBe('1,5 detik')
    expect(compareWithBefore(3, 3, '7 hari sebelumnya')).toBe('Sama dengan 7 hari sebelumnya')
    expect(compareWithBefore(3, 1, '7 hari sebelumnya')).toBe('7 hari sebelumnya: 1')
    expect(sharePercent(1, 0)).toBe(0)
    expect(sharePercent(1, 3)).toBe(33)
  })

  it('explains the email status that the alert job will follow', () => {
    expect(describeEmailStatus(incident({}))).toBe('Dikirim bila belum kamu lihat dalam 30 menit')
    expect(describeEmailStatus(incident({ severity: 'critical' }))).toBe(
      'Dikirim bila belum kamu lihat dalam 10 menit'
    )
    expect(describeEmailStatus(incident({ seen: true }))).toBe(
      'Tidak dikirim karena sudah kamu lihat'
    )
    expect(describeEmailStatus(incident({ emailedAt: minutesAgo(1), seen: true }))).toBe(
      'Sudah dikirim ke emailmu'
    )
    expect(describeEmailStatus(incident({ severity: 'info' }))).toBe(
      'Catatan tidak dikirim lewat email'
    )
    expect(describeEmailStatus(incident({ status: 'acknowledged' }))).toBe('Tidak perlu dikirim')
  })

  it('summarises trends and finds the busiest day', () => {
    const series = [day('2026-12-26', 2), day('2026-12-27', 7), day('2026-12-28', 7)]
    expect(sumTrend(series, 'errors')).toBe(16)
    expect(peakTrendDay(series, 'errors')?.date).toBe('2026-12-27')
    expect(peakTrendDay(series, 'tokens')).toBeNull()
  })

  it('points to the store stage that loses the most stores', () => {
    const journey = { registered: 10, withMenu: 8, withSale: 3, sellingLast7Days: 2 }
    expect(journeySteps(journey).map((step) => step.percent)).toEqual([100, 80, 30, 20])
    expect(journeyInsight(journey)).toBe(
      'Paling banyak berhenti sebelum tahap pernah berjualan: 5 toko'
    )
    expect(
      journeyInsight({ registered: 2, withMenu: 2, withSale: 2, sellingLast7Days: 2 })
    ).toBeNull()
  })

  it('menghitung jendela jam sepi pemeliharaan, adopsi fitur, dan respons AI', () => {
    const quiet = computeQuietMaintenanceWindow([
      { hour: 10, count: 40 },
      { hour: 12, count: 55 },
      { hour: 19, count: 5 }
    ])
    expect(quiet).toEqual({
      startHour: 0,
      endHour: 3,
      sharePercent: 0,
      totalTransactions: 100
    })
    expect(formatQuietWindowHint(quiet)).toContain('00.00–03.00 WIB')
    expect(computeQuietMaintenanceWindow([])).toBeNull()

    expect(
      featureAdoptionInsight({
        activeStores: 10,
        items: [
          { key: 'pos', stores: 8, percent: 80 },
          { key: 'purchase_orders', stores: 2, percent: 20 }
        ]
      })
    ).toBe('Kasir dipakai 80% toko aktif, sedangkan Belanja Stok baru 20%')

    expect(
      aiResponsesInsight({ total: 10, approved: 6, modified: 2, rejected: 1, expired: 1 })
    ).toBe('80% dari 10 saran asisten diterima pemilik')
  })
})
