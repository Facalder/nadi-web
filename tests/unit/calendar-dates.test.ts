import { describe, expect, it } from 'vitest'
import {
  combineImpactBps,
  eventsOnDate,
  getMonthGridRange,
  occursOnDate
} from '@/shared/calendar-dates'

describe('Aturan tanggal kalender toko', () => {
  it('menampilkan agenda bulanan di tiap bulan sejak tanggal mulainya', () => {
    const payday = { eventDate: '2026-03-25', isRecurringMonthly: true }
    expect(occursOnDate(payday, '2026-03-25')).toBe(true)
    expect(occursOnDate(payday, '2027-01-25')).toBe(true)
    expect(occursOnDate(payday, '2026-02-25')).toBe(false)
    expect(occursOnDate(payday, '2026-04-24')).toBe(false)
  })

  it('menampilkan agenda sekali jalan hanya di tanggalnya', () => {
    const holiday = { eventDate: '2026-08-17', isRecurringMonthly: false }
    expect(occursOnDate(holiday, '2026-08-17')).toBe(true)
    expect(occursOnDate(holiday, '2026-09-17')).toBe(false)
  })

  it('mencakup tanggal luar bulan yang tampil di kisi kalender', () => {
    expect(getMonthGridRange('2026-12')).toEqual({ fromDate: '2026-11-25', toDate: '2027-01-06' })
    expect(getMonthGridRange('2028-02')).toEqual({ fromDate: '2028-01-26', toDate: '2028-03-06' })
  })

  it('mendahulukan agenda toko atas agenda bawaan berkategori sama', () => {
    const base = { isRecurringMonthly: false, eventDate: '2027-08-17' }
    const holiday = { ...base, eventCategory: 'national_holiday' }
    const shared = { ...holiday, workspaceId: null, title: 'Bawaan' }
    const own = { ...holiday, workspaceId: 'w1', title: 'Toko' }
    const promo = { ...base, workspaceId: 'w1', eventCategory: 'promo', title: 'Promo' }

    expect(eventsOnDate([shared, promo], '2027-08-17').map((e) => e.title)).toEqual([
      'Bawaan',
      'Promo'
    ])
    expect(eventsOnDate([shared, own, promo], '2027-08-17').map((e) => e.title)).toEqual([
      'Toko',
      'Promo'
    ])
    expect(eventsOnDate([shared, own], '2027-08-18')).toEqual([])
  })

  it('mengalikan dampak agenda di hari yang sama dan membatasinya', () => {
    expect(combineImpactBps([])).toBe(10000)
    expect(combineImpactBps([{ impactWeightBps: 12500 }, { impactWeightBps: 13000 }])).toBe(16250)
    expect(combineImpactBps([{ impactWeightBps: 30000 }, { impactWeightBps: 30000 }])).toBe(30000)
  })
})
